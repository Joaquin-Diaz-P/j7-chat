export const defaultShortcuts = {
  shortcut: 'Alt+Space',
  captureShortcut: 'Alt+Shift+Space',
  voiceModifier: 'right-option',
} as const;

export function accelerator(e: Pick<KeyboardEvent,'code'|'altKey'|'ctrlKey'|'metaKey'|'shiftKey'>): string | undefined {
 const codes: Record<string,string>={Space:'Space',Tab:'Tab',Enter:'Enter',Escape:'Escape',Backspace:'Backspace',Delete:'Delete',ArrowUp:'Up',ArrowDown:'Down',ArrowLeft:'Left',ArrowRight:'Right',Home:'Home',End:'End',PageUp:'PageUp',PageDown:'PageDown',Semicolon:';',Comma:',',Period:'.',Slash:'/',BracketLeft:'[',BracketRight:']',Quote:"'",Minus:'-',Equal:'=',Backslash:'\\'};
 const key = /^(Key[A-Z]|Digit[0-9])$/.test(e.code) ? e.code.replace(/^(Key|Digit)/,'') : /^F(?:[1-9]|1[0-9]|2[0-4])$/.test(e.code) ? e.code : codes[e.code];
 const mods = [e.metaKey?'Command':'',e.ctrlKey?'Control':'',e.altKey?'Alt':'',e.shiftKey?'Shift':''].filter(Boolean);
 return e.code!=='Tab' && key && mods.length ? [...mods,key].join('+') : undefined;
}
export function voiceModifier(code: string) {
 const match = /^(Alt|Meta|Control|Shift)(Left|Right)$/.exec(code);
 return code==='Fn' ? 'fn' : match ? `${match[2]!.toLowerCase()}-${({Alt:'option',Meta:'command',Control:'control',Shift:'shift'} as Record<string,string>)[match[1]!]}` : undefined;
}
export function shortcutIdentity(value: string) { return value.split('+').map(x=>({Cmd:'Command',Option:'Alt',Ctrl:'Control'}[x] ?? x)).sort().join('+'); }
export function isAccelerator(value: unknown): value is string {
 return typeof value==='string' && !/(?:^|\+)Tab$/i.test(value) && /^(?:(?:Alt|Option|Command|Cmd|CommandOrControl|Control|Ctrl|Shift)\+)+(?:[A-Z0-9]|F(?:[1-9]|1[0-9]|2[0-4])|Space|Tab|Enter|Escape|Backspace|Delete|Up|Down|Left|Right|Home|End|PageUp|PageDown|[;,./\[\]'=\-\\])$/i.test(value);
}
export function resolveShortcutBindings(previous: {shortcut:string;captureShortcut:string}, requested: Partial<{shortcut:string;captureShortcut:string}>) {
 const next={shortcut:requested.shortcut??previous.shortcut,captureShortcut:requested.captureShortcut??previous.captureShortcut};
 // Recording the other J7 binding exchanges the pair in one settings transaction.
 if(requested.shortcut!==undefined && requested.captureShortcut===undefined && shortcutIdentity(next.shortcut)===shortcutIdentity(previous.captureShortcut))next.captureShortcut=previous.shortcut;
 if(requested.captureShortcut!==undefined && requested.shortcut===undefined && shortcutIdentity(next.captureShortcut)===shortcutIdentity(previous.shortcut))next.shortcut=previous.captureShortcut;
 return next;
}
export function replaceShortcuts(changes: {previous:string;next:string;activate:(key:string)=>boolean}[], unregister:(key:string)=>void, failure:string) {
 const changed=changes.filter(change=>shortcutIdentity(change.next)!==shortcutIdentity(change.previous));
 if(!changed.length)return;
 const installed:string[]=[];
 // Release the complete changed set first, so two J7 bindings can exchange keys.
 changed.forEach(change=>unregister(change.previous));
 try {
  for(const change of changed) {
   if(!change.activate(change.next))throw new Error(failure);
   installed.push(change.next);
  }
 } catch(error) {
  installed.forEach(unregister);
  // Restore each original callback as well as its key after a partial failure.
  for(const change of changed)change.activate(change.previous);
  throw error;
 }
}
export function shortcutLabel(value: string) {
 const side = /^(left|right)-(option|command|control|shift)$/.exec(value);
 if (side) return `${({option:'⌥',command:'⌘',control:'⌃',shift:'⇧'} as Record<string,string>)[side[2]!]} ${side[1]==='left'?'izquierdo':'derecho'}`;
 return value.split('+').map(x=>({Command:'⌘',Cmd:'⌘',CommandOrControl:'⌘',Control:'⌃',Ctrl:'⌃',Alt:'⌥',Option:'⌥',Shift:'⇧'} as Record<string,string>)[x] ?? x).join(' ');
}

export function isSettingsShortcut(event: Pick<KeyboardEvent, "metaKey" | "ctrlKey" | "altKey" | "shiftKey" | "code" | "key">): boolean {
 return event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey && (event.code === "Comma" || event.key === ",");
}

export function recorderAction(code: string): 'cancel' | 'leave' | 'record' {
 return code==='Escape'?'cancel':code==='Tab'?'leave':'record';
}
