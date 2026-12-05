import { isPreviewVisible, updateGlass } from "./native/glass.js";
import { capturesScreenPoint, type HitRect } from "../shared/hit-test.js";
import { defaultAnchor, canvasAnchor, validAnchor, cardLayout, resizeCard } from "./window-geometry.js";
import { app, BrowserWindow, screen, nativeTheme } from "electron";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
  VisibilityClock,
  UserMoveTracker,
  type Area,
} from "./window-state.js";
import type { SettingsStore } from "./settings.js";
import type { ChatService } from "./chat/service.js";
import type { Position } from "./settings.js";
export class Panel {
  readonly window: BrowserWindow;
  suppressHide = false;
  private clock: VisibilityClock;
  private displayId: string | undefined;
  private anchor: Position | undefined;
  private userMoving = new UserMoveTracker();
  private hideTimer: ReturnType<typeof setTimeout> | undefined;
  private regions: HitRect[] = [];
  private offset = { x: 0, y: 0 };
  private cardHeight = 106;
  private compactHeight = 106;
  private glassOpacity = 0;
  private captured: boolean | undefined;
  /** Where the card was when the current drag began; set only while dragging. */
  private dragStart: Position | undefined;
  private bounds: Area = { x: 0, y: 0, width: 828, height: 728 };
  private expanded = false;
  private cardWidth = 520;
  private resizeStart: {card:Area;area:Area;edge:string} | undefined;
  private restore: {anchor:Position;size:{width:number;height:number}} | undefined;
  private ready = false;
  private pendingShow = false;
  private shortcutDownAt: number | undefined;
  private shortcutShouldToggle = false;
  private hasAttachments = false;
  private outsideInteraction = false;
  private spaceFocusTimer: ReturnType<typeof setTimeout> | undefined;
  private previousWindow: BrowserWindow | undefined;
  private activatePreviousApp: (() => Promise<boolean>) | undefined;
  private pointerWatch: ((enabled: boolean) => Promise<unknown>) | undefined;
  private pointerWatched = false;
  constructor(
    readonly settings: SettingsStore,
    private chat: ChatService,
    now: () => number = Date.now,
  ) {
    this.clock = new VisibilityClock(now);
    this.window = new BrowserWindow({
      width: 828,
      height: 728,
      type: "panel",
      frame: false,
      transparent: true,
      roundedCorners: true,
      hasShadow: false,
      resizable: false,
      fullscreenable: false,
      show: false,
      webPreferences: {
        preload: join(
          fileURLToPath(new URL(".", import.meta.url)),
          "../preload/index.cjs",
        ),
        contextIsolation: true,
        sandbox: true,
        nodeIntegration: false,
      },
    });
    this.window.setIgnoreMouseEvents(true, { forward: true });
    this.window.setAlwaysOnTop(true, "floating");
    this.window.setVisibleOnAllWorkspaces(true, {
      visibleOnFullScreen: true,
      skipTransformProcessType: true,
    });
    // A Space transition also blurs panels. Only an actual outside click dismisses
    // this window; the native helper observes clicks even when another app is active.
    this.window.on("focus", () => { this.outsideInteraction = false; if (!this.window.isDestroyed()) this.notify(true); });
    this.window.on("blur", () => { if (!this.window.isDestroyed() && !this.hideTimer) this.notify(true); });
    this.window.on("will-move", () => { this.userMoving.willMove(); });
    this.window.on("moved", () => {
      const bounds = this.window.getBounds();
      this.bounds = bounds;
      const base = canvasAnchor(bounds);
      const x = base.x + this.offset.x, y = base.y + this.offset.y;
      if (!this.userMoving.isUserMove(bounds) || !this.displayId) return;
      this.anchor = { x, y };
      this.displayId = String(this.displayFor({ x, y }).id);
      settings.update({
        positions: { ...settings.value.positions, [this.displayId]: { x, y } },
      });
    });
    this.window.on("show", () => { this.updatePointerWatch(true); });
    this.window.on("hide", () => { this.updatePointerWatch(false); });
    this.window.on("closed", () => {
      clearTimeout(this.spaceFocusTimer);
      this.updatePointerWatch(false);
    });
    nativeTheme.themeSource = settings.value.theme;
    const themeUpdated = () => {
      if (this.window.isDestroyed()) return;
      if(this.regions[0]) updateGlass(this.window,this.regions[0],nativeTheme.shouldUseDarkColors,this.glassOpacity);
      this.notify(true);
    };
    nativeTheme.on("updated", themeUpdated);
    this.window.once("closed",()=>nativeTheme.removeListener("updated",themeUpdated));
    this.window.webContents.on("will-navigate", (event) =>
      event.preventDefault(),
    );
    this.window.webContents.on("will-frame-navigate", event => {
      if (!event.isMainFrame && event.initiator === this.window.webContents.mainFrame && /^j7-artifact:\/\/document\/[a-f0-9]{48}$/.test(event.url)) return;
      event.preventDefault();
    });
    this.window.webContents.setWindowOpenHandler(({ url }) => {
      void this.openExternal(url);
      return { action: "deny" };
    });
    const url = process.env.ELECTRON_RENDERER_URL;
    if (url) void this.window.loadURL(url).catch(() => console.error("Renderer load failed"));
    else
      void this.window.loadFile(
        join(
          fileURLToPath(new URL(".", import.meta.url)),
          "../renderer/index.html",
        ),
      ).catch(() => console.error("Renderer load failed"));
  }
  setHistory(open: boolean) {
    if (this.settings.value.historyOpen === open) return;
    this.settings.update({ historyOpen: open });
    this.notify(true);
  }

  get voiceModifier() { return this.settings.value.voiceModifier; }
  setActivatePreviousApp(activate: () => Promise<boolean>) {
    this.activatePreviousApp = activate;
  }
  setPointerWatch(watch: (enabled: boolean) => Promise<unknown>) {
    this.pointerWatch = watch;
    if (!this.window.isDestroyed() && this.window.isVisible()) this.updatePointerWatch(true);
  }
  private updatePointerWatch(enabled: boolean) {
    if (Boolean(this.pointerWatched) === enabled) return;
    this.pointerWatched = enabled;
    void this.pointerWatch?.(enabled).catch(() => {});
  }
  private hideSuppressed() {
    return this.suppressHide || isPreviewVisible();
  }
  private async openExternal(url: string) {
    if (/^https?:\/\//.test(url)) {
      const { shell } = await import("electron");
      await shell.openExternal(url);
    }
  }
  rendererReady() {
    this.ready = true;
    this.notify(true);
    if (this.pendingShow) {
      this.pendingShow = false;
      this.show();
    }
  }
  notify(resume: boolean, appeared = false) {
    if (this.ready)
      this.window.webContents.send("window:state", {
        offset: this.offset,
        cardWidth: this.cardWidth,
        filled: !!this.restore,
        resume,
        appeared,
        historyOpen: this.settings.value.historyOpen,
        focused: this.window.isFocused(),
        pinned: this.settings.value.pinned,
        dark: nativeTheme.shouldUseDarkColors,
      });
  }
  private cursorDisplay() {
    return screen.getDisplayNearestPoint(screen.getCursorScreenPoint());
  }
  private isOnCursorDisplay() {
    return !this.displayId || String(this.cursorDisplay().id) === this.displayId;
  }
  private prepareDisplay(display: Electron.Display) {
    this.displayId = String(display.id);
    // Filling lasts until the panel hides or moves to another display; it reopens at the size chosen by hand.
    this.restore = undefined;
    const saved = this.settings.value.positions[this.displayId];
    const area = display.workArea;
    this.anchor = validAnchor(area, saved) ?? defaultAnchor(area);
    if (saved && this.anchor !== saved) {
      const positions = { ...this.settings.value.positions };
      delete positions[this.displayId];
      this.settings.update({ positions });
    }
    return area;
  }
  show() {
    this.outsideInteraction = false;
    const interruptedHide = !!this.hideTimer;
    clearTimeout(this.hideTimer);
    this.hideTimer = undefined;
    if (!this.ready) {
      this.pendingShow = true;
      return;
    }
    const focused = BrowserWindow.getFocusedWindow();
    this.previousWindow = focused && focused !== this.window ? focused : undefined;
    if (this.window.isVisible()) {
      const display = this.displayId ? this.cursorDisplay() : undefined;
      if (display && String(display.id) !== this.displayId) {
        const area = this.prepareDisplay(display);
        this.layout(
          this.expanded ? 680 : this.compactHeight,
          this.settings.value.historyOpen,
          area,
        );
      }
      this.updateCapture();
      this.window.focus();
      this.notify(true, interruptedHide);
      return;
    }
    const display = this.cursorDisplay();
    const resume = this.clock.shouldResume();
    if (!resume) this.chat.newChat();
    const area = this.prepareDisplay(display);
    this.layout(this.settings.value.historyOpen || this.chat.snapshot().messages.length ? 680 : (resume ? this.compactHeight : 106), this.settings.value.historyOpen, area);
    this.updateCapture();
    if (this.regions[0]) updateGlass(this.window, this.regions[0], nativeTheme.shouldUseDarkColors, 0);
    this.window.show();
    this.updatePointerWatch(true);
    this.updateCapture();
    this.window.focus();
    this.notify(resume, true);
  }
  beginShortcut() {
    // macOS repeats global shortcut callbacks while the key remains down.
    if (this.shortcutDownAt !== undefined) return false;
    this.shortcutDownAt = Date.now();
    this.shortcutShouldToggle = !this.hideTimer && this.window.isVisible() && this.window.isFocused() && this.isOnCursorDisplay();
    if (!this.shortcutShouldToggle) this.show();
    return true;
  }
  endShortcut(cancelled = false) {
    if (this.shortcutDownAt === undefined) return;
    const tapped = Date.now() - this.shortcutDownAt < 200;
    this.shortcutDownAt = undefined;
    if (!this.window.isDestroyed() && !this.hideSuppressed() &&
        ((!cancelled && tapped && this.shortcutShouldToggle) ||
         (!this.settings.value.pinned && !this.hasAttachments && this.outsideInteraction))) this.hide();
    this.shortcutShouldToggle = false;
  }
  pointerDown(point: Position) {
    if (this.window.isDestroyed() || !this.window.isVisible()) return;
    if (isPreviewVisible()) return;
    this.outsideInteraction = !capturesScreenPoint(point, this.bounds, this.regions);
    if (this.outsideInteraction) {
      clearTimeout(this.spaceFocusTimer);
      if (!this.settings.value.pinned && this.shortcutDownAt === undefined && !this.hideSuppressed()) this.hide();
    }
  }
  spaceChanged() {
    clearTimeout(this.spaceFocusTimer);
    if (this.window.isDestroyed() || !this.window.isVisible() || this.hideTimer || this.outsideInteraction || this.hideSuppressed()) return;
    // Let macOS finish activating the destination Space before making the panel key.
    this.spaceFocusTimer = setTimeout(() => {
      this.spaceFocusTimer = undefined;
      if (this.window.isDestroyed() || !this.window.isVisible() || this.hideTimer || this.outsideInteraction || this.hideSuppressed()) return;
      this.window.focus();
      this.window.webContents.focus();
    }, 100);
  }
  toggle() {
    if (this.hideTimer) { this.show(); return; }
    if (this.window.isVisible() && this.window.isFocused() && this.isOnCursorDisplay()) this.hide();
    else this.show();
  }
  hide() {
    clearTimeout(this.spaceFocusTimer);
    if (!this.window.isVisible()) return;
    if (this.hideTimer) return;
    this.window.webContents.send("window:hiding");
    this.hideTimer = setTimeout(() => {
      this.hideTimer = undefined;
      this.clock.hide();
      // Read focus before hiding: once the bar hides, macOS may hand focus to Settings on its own.
      // Settings opened from the bar already took focus; handing it back to the previous app would cover it.
      const focused = BrowserWindow.getFocusedWindow();
      const focusMovedToJ7 = !!focused && focused !== this.window && !focused.isDestroyed();
      this.window.hide();
      this.updatePointerWatch(false);
      if (focusMovedToJ7) return;
      const otherVisibleWindow = BrowserWindow.getAllWindows().some(
        window => window !== this.window && !window.isDestroyed() && window.isVisible(),
      );
      if (!otherVisibleWindow) app.hide();
      else if (this.previousWindow && !this.previousWindow.isDestroyed() && this.previousWindow.isVisible()) {
        this.previousWindow.focus();
      } else {
        void this.activatePreviousApp?.().catch(() => {});
      }
    }, 150);
  }
  beginMoveCard() {
    const base = canvasAnchor(this.window.getBounds());
    this.dragStart = {x:base.x+this.offset.x,y:base.y+this.offset.y};
    // Dragging a filled card turns it into an ordinary card of that size.
    if (this.restore && this.displayId) this.settings.value.sizes[this.displayId] = {width:this.cardWidth,height:this.cardHeight};
    this.restore = undefined;
    this.updateCapture();
  }
  moveCard(dx: number, dy: number) {
    // Measured from the drag's start, so after the card stops at an edge it is back under the
    // pointer as soon as the pointer returns, instead of drifting away from it.
    if (!this.dragStart) return;
    const target = {x:this.dragStart.x+dx,y:this.dragStart.y+dy};
    const display = this.displayFor(target);
    const {card, canvas, offset} = cardLayout(display.workArea, target, this.cardHeight, this.settings.value.historyOpen, this.expanded ? {width:this.cardWidth,height:this.cardHeight} : undefined);
    this.anchor = {x:card.x+card.width-260,y:card.y+card.height};
    this.displayId = String(display.id);
    // While the card keeps its place in the canvas only the window moves; the renderer needs no update.
    if (offset.x !== this.offset.x || offset.y !== this.offset.y) { this.layout(this.cardHeight, this.settings.value.historyOpen); return; }
    this.place(canvas);
    this.updateCapture();
  }
  /** The display under the card's middle owns it, so dragging across monitors hands the card over. */
  private displayFor(anchor: Position) {
    const width = this.cardWidth;
    return screen.getDisplayNearestPoint({x:Math.round(anchor.x+260-width/2),y:Math.round(anchor.y-this.cardHeight/2)});
  }
  endMoveCard() {
    this.dragStart = undefined;
    this.updateCapture();
    if(this.displayId && this.anchor) this.settings.update({positions:{...this.settings.value.positions,[this.displayId]:this.anchor}});
  }
  layout(height: number, history: boolean, displayArea?: Area, collapsed = false) {
    this.expanded = height >= 680 || history;
    if (!this.expanded && this.restore) this.restore = undefined;
    this.cardHeight = height;
    if (!this.expanded) {
      this.compactHeight = height;
      // Manual pinning belongs to the expanded view, where its button is visible. A chat folded with
      // the yellow light is still that view, so it stays pinned.
      if (this.settings.value.pinned && !collapsed) this.settings.update({ pinned: false });
    }
    if (!this.anchor) return;
    const area = displayArea ?? this.displayFor(this.anchor).workArea;
    // Filling is a temporary state: the remembered size stays the one the user chose by hand.
    const size = !this.expanded ? undefined : this.restore ? {width:area.width,height:area.height} : this.settings.value.sizes?.[this.displayId ?? ''] ?? {width:history?780:520,height:680};
    const layout = cardLayout(area, this.anchor, height, history, size);
    this.cardWidth = layout.card.width;
    this.cardHeight = layout.card.height;
    this.offset = layout.offset;
    this.place(layout.canvas);
    const {card, canvas} = layout;
    this.regions = [{left:card.x-canvas.x, top:card.y-canvas.y, right:card.x-canvas.x+card.width, bottom:card.y-canvas.y+card.height}];
    // The renderer reports the presented rect, including transitions. Never jump the glass to the target.
    this.updateCapture();
    this.notify(true);
  }
  pointerMoved() { if (this.window.isVisible()) this.updateCapture(); }
  setRegions(regions: HitRect[], opacity = 1) {
    this.glassOpacity = opacity;
    this.regions = regions;
    if (regions[0]) updateGlass(this.window,regions[0],nativeTheme.shouldUseDarkColors,opacity);
    this.updateCapture();
  }
  beginResize(edge:string) {
    if (!this.expanded || !this.anchor) return;
    this.restore = undefined;
    const area = this.displayFor(this.anchor).workArea;
    const {card} = cardLayout(area,this.anchor,this.cardHeight,this.settings.value.historyOpen,{width:this.cardWidth,height:this.cardHeight});
    this.resizeStart = {card,area,edge};
    this.updateCapture();
  }
  resize(dx:number,dy:number) {
    if (!this.resizeStart) return;
    const {card,area,edge} = this.resizeStart;
    this.applyCard(resizeCard(card,area,edge,dx,dy,this.settings.value.historyOpen));
  }
  endResize() {
    this.resizeStart = undefined;
    this.saveSize();
    this.updateCapture();
  }
  private saveSize() {
    if(this.displayId) this.settings.update({sizes:{...this.settings.value.sizes,[this.displayId]:{width:this.cardWidth,height:this.cardHeight}},positions:{...this.settings.value.positions,[this.displayId]:this.anchor!}});
  }
  private applyCard(card:Area) {
    this.anchor = {x:card.x+card.width-260,y:card.y+card.height};
    // Avoid disk writes during the gesture. layout reads the in-memory choice.
    if(this.displayId) this.settings.value.sizes[this.displayId] = {width:card.width,height:card.height};
    this.layout(680,this.settings.value.historyOpen);
  }
  toggleFill() {
    if(!this.expanded || !this.anchor) return;
    if(this.restore) {
      const previous=this.restore; this.restore=undefined;
      this.applyCard({x:previous.anchor.x+260-previous.size.width,y:previous.anchor.y-previous.size.height,...previous.size});
      this.saveSize();
    } else {
      const area = this.displayFor(this.anchor).workArea;
      this.restore={anchor:{...this.anchor},size:{width:this.cardWidth,height:this.cardHeight}};
      this.anchor={x:area.x+area.width-260,y:area.y+area.height};
      this.layout(680,this.settings.value.historyOpen);
    }
    this.notify(true);
  }
  private updateCapture() {
    // While dragging, the window keeps every mouse event: the pointer can outrun a card stopped at an
    // edge, and a release passed through to the app behind would leave the drag stuck.
    const capture = !!this.resizeStart || !!this.dragStart || capturesScreenPoint(screen.getCursorScreenPoint(), this.bounds, this.regions);
    if (capture !== this.captured) {
      this.captured = capture;
      this.window.setIgnoreMouseEvents(!capture, { forward: true });
    }
  }
  private place(bounds: Area) {

    this.bounds = bounds;
    this.userMoving.programmatic(bounds);
    this.window.setBounds(bounds, false);
  }
  setAttachmentState(present: boolean) {
    const added = present && !this.hasAttachments;
    this.hasAttachments = present;
    // Only a new drop can cancel dismissal; later import updates cannot undo an outside click.
    if (added && this.hideTimer) {
      clearTimeout(this.hideTimer);
      this.hideTimer = undefined;
      this.notify(true, true);
    }
  }
  setPinned(pinned: boolean) {
    this.settings.update({ pinned });
    this.notify(true);
  }
}
