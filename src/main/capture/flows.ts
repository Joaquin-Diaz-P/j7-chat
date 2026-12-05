import type { CaptureEvent, CapturePhase, CaptureState } from '../../shared/capture.js';
import type { Attachment } from '../providers/types.js';
import type { Hex } from '../voice/hex.js';
export interface FlowPorts {
  /** Resolves undefined when J7 lacks the screen recording permission. */
  capture(displayId?: number): Promise<Attachment | undefined>; show(): void; hide(): void; visible(): boolean;
  emit(event: CaptureEvent): void; protect(value: boolean): void;
}
export class CaptureFlows {
  state: CaptureState = { phase:'idle', seconds:0 };
  private generation = 0;
  private recording = false;
  private beginning: Promise<{code:number;text:string}> | undefined;
  private capturing: Promise<boolean> | undefined;
  private cancelCapture: (() => void) | undefined;
  private stopping: ReturnType<Hex["stop"]> | undefined;
  private stop() { return this.stopping ??= this.hex.stop().finally(() => { this.stopping = undefined; }); }
  private started = new Date();
  private timer: ReturnType<typeof setInterval> | undefined;
  private attachment: Attachment | undefined;
  private wasVisible = false;
  private released = false;
  private autoSend = true;
  // Without screen recording, voice still works; the notice stays up while the flow runs.
  private screenMissing = false;
  // A failed screenshot never costs the dictation: the text stays in the box for review instead of being sent.
  private captureFailed = false;
  private disposed = false;
  /** Double tap or microphone button: keeps recording until explicitly finished. */
  locked = false;
  constructor(private ports: FlowPorts, private hex: Pick<Hex,'begin'|'start'|'stop'|'recoverSince'>, private now = Date.now) {}
  private phase(phase: CapturePhase) { this.state = { phase, seconds:0, ...(phase === 'listening' && this.locked ? {locked:true} : {}), ...(this.screenMissing ? {permission:'screen' as const} : {}) }; this.ports.emit({state:this.state}); }
  async question(displayId?: number) {
    if (['capturing','opening','listening','transcribing','recovering','queued'].includes(this.state.phase)) return;
    this.phase('capturing');
    try { const attachment = await this.ports.capture(displayId); this.screenMissing = !attachment; this.ports.show(); this.phase('idle'); if (attachment) this.ports.emit({state:this.state,attachment}); }
    catch { this.ports.show(); this.phase('failed'); }
  }
  async begin(locked = false, captureScreen = true, displayId?: number) {
    if (this.disposed || this.stopping || ['capturing','opening','listening','transcribing','recovering','queued','sending'].includes(this.state.phase)) { this.ports.emit({state:{...this.state,busy:true}}); return; }
    this.attachment = undefined; this.screenMissing = false; this.captureFailed = false;
    const token = ++this.generation; this.released = false; this.autoSend = captureScreen; this.locked = locked; this.wasVisible = this.ports.visible();
    this.ports.protect(true);
    this.ports.show();
    this.phase('capturing');
    let finishCapture!: (ok: boolean) => void;
    const captureDone = captureScreen ? new Promise<boolean>(resolve => { finishCapture = resolve; }) : undefined;
    if (captureDone) {
      const abortCapture = () => finishCapture(false);
      this.capturing = captureDone;
      this.cancelCapture = abortCapture;
      const startCapture = (): Promise<Attachment | undefined> => {
        try { return this.ports.capture(displayId); }
        catch (error) { return Promise.reject(error); }
      };
      void startCapture()
        .then(attachment => {
          if (token !== this.generation) return true;
          this.attachment = attachment;
          this.screenMissing = !attachment;
          if (this.screenMissing) this.state = {...this.state, permission:'screen' as const};
          this.ports.emit({state:this.state, ...(attachment ? {attachment} : {})});
          return true;
        })
        .catch(() => { if (token === this.generation) this.captureFailed = true; return false; })
        .then(ok => {
          if (this.capturing === captureDone) this.capturing = undefined;
          if (this.cancelCapture === abortCapture) this.cancelCapture = undefined;
          finishCapture(ok);
        });
    }
    try {
      this.started = new Date(this.now());
      // Mark before awaiting: cancellation must stop even an in-flight start.
      this.recording = true;
      let result = await (this.beginning = this.hex.begin().finally(()=>{this.beginning=undefined;}));
      if (result.code === 3 && token === this.generation) { this.phase('opening'); await this.hex.start(); if (token === this.generation) result = await (this.beginning = this.hex.begin().finally(()=>{this.beginning=undefined;})); }
      if (token !== this.generation) { if (result.code !== 5 && (!this.recording || this.stopping)) await this.stop(); return; }
      if (result.code === 5) {
        ++this.generation;
        this.capturing = undefined; this.cancelCapture?.(); this.cancelCapture = undefined;
        this.recording = false; this.locked = false; this.phase('idle'); this.state = {...this.state,hexBusy:true}; this.ports.emit({state:this.state}); this.ports.protect(false); return;
      }
      if (result.code !== 0) throw new Error('Hex start');
      this.phase('listening');
      if (this.released) await this.end();
    } catch {
      const failedToken = token === this.generation ? ++this.generation : -1;
      if (failedToken !== -1) { this.capturing = undefined; this.cancelCapture?.(); this.cancelCapture = undefined; }
      if (failedToken === this.generation && this.recording) { await this.stop(); if (failedToken === this.generation) this.recording = false; }
      if (failedToken === this.generation) { this.locked = false; this.phase('failed'); this.ports.protect(false); }
    }
  }
  async end(autoSend = this.autoSend) {
    // Sending may be requested while Hex is already producing the transcript.
    if (['capturing','opening','listening','transcribing','recovering'].includes(this.state.phase)) this.autoSend = autoSend;
    if (this.state.phase === 'capturing' || this.state.phase === 'opening') { this.released = true; return; }
    if (this.state.phase !== 'listening') return;
    const token = this.generation; this.locked = false; this.phase('transcribing');
    const start = this.now();
    this.timer = setInterval(() => { this.state = {...this.state,seconds:Math.floor((this.now()-start)/1000)}; this.ports.emit({state:this.state}); }, 1000);
    const capture = this.capturing;
    const result = await this.stop(); if (token === this.generation) this.recording = false; clearInterval(this.timer);
    if (token !== this.generation) return;
    if (capture) {
      await capture;
      if (token !== this.generation) return;
    }
    if (this.captureFailed) this.autoSend = false;
    if (result.code === 4) { this.phase('empty'); this.ports.protect(false); setTimeout(() => { if (this.state.phase === 'empty') this.phase('idle'); },2000); return; }
    if (result.code !== 0 || !result.text) { await this.recover(); return; }
    this.deliver(result.text);
  }
  private deliver(text: string) {
    this.phase(this.autoSend ? 'sending' : 'idle');
    this.ports.emit({state:this.state,text,autoSend:this.autoSend});
    if (!this.autoSend) this.ports.protect(false);
  }
  async recover() {
    const token = this.generation; this.phase('recovering');
    const text = await this.hex.recoverSince(this.started);
    if (token !== this.generation) return;
    if (text) this.deliver(text); else { this.phase('failed'); this.state = {...this.state,recoverable:true}; this.ports.emit({state:this.state}); this.ports.protect(false); }
  }
  acknowledge(phase: 'idle'|'queued'|'failed') { this.phase(phase); this.ports.protect(phase === 'queued'); }
  async cancel(chord = false) {
    const token = ++this.generation; this.locked = false; clearInterval(this.timer);
    this.capturing = undefined; this.cancelCapture?.(); this.cancelCapture = undefined;
    this.phase('cancelled'); this.ports.protect(false);
    if (chord) {
      if (this.attachment) this.ports.emit({state:this.state,removeId:this.attachment.id!});
      if (!this.wasVisible) this.ports.hide();
    }
    if (this.recording) { await this.stop(); if (token === this.generation) this.recording = false; }
  }
  async dispose() {
    this.disposed = true;
    (this.hex as { prepareShutdown?: () => void }).prepareShutdown?.();
    let timer: ReturnType<typeof setTimeout> | undefined;
    await Promise.race([(async () => { const pending = this.beginning; await this.cancel(); if (pending) { await pending; await this.stop(); } })(), new Promise<void>(resolve => { timer = setTimeout(resolve, 3000); })]);
    clearTimeout(timer);
    (this.hex as { abort?: () => void }).abort?.();
  }
}
