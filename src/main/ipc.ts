import { SqliteChatStore } from "./chat/sqlite-store.js";
import { ipcMain } from "electron";
import { showSettingsNotice } from "./tray.js";
import { fromMainFrame } from "./ipc-trust.js";
import type { Panel } from "./window.js";
import type { ChatService } from "./chat/service.js";
import type { AttachmentStore } from "./attachments/index.js";
export function registerIpc(panel: Panel, chat: ChatService, attachments: AttachmentStore) {
  panel.window.webContents.on("before-input-event", (event, input) => {
    if(input.type === "keyDown" && input.meta && input.control && !input.alt && !input.shift && input.code === "KeyF") { event.preventDefault(); panel.toggleFill(); }
    if (input.type === "keyDown" && input.meta && !input.control && !input.alt && !input.shift && (input.code === "Comma" || input.key === ",")) {
      event.preventDefault();
      showSettingsNotice(panel);
    }
  });
  const trusted = (
    event: Electron.IpcMainEvent | Electron.IpcMainInvokeEvent,
  ) => fromMainFrame(panel.window, event);
  ipcMain.handle("history:list",(event,query:unknown='',offset:unknown=0)=>{
    if(trusted(event) && chat.store instanceof SqliteChatStore && typeof query==='string' && query.length<=1000 && typeof offset==='number' && Number.isSafeInteger(offset) && offset>=0) return chat.store.list(query,offset);
    return [];
  });
  ipcMain.handle("history:action",async(event,action:unknown,id:unknown,value:unknown)=>{
    if(!trusted(event) || typeof id!=='string')return;
    if(action==='open' && typeof value==='boolean') {panel.setHistory(value);return;}
    const store=chat.store; if(!(store instanceof SqliteChatStore))return;
    if(action==='rename' && typeof value==='string' && value.trim()){store.rename(id,value.trim());chat.touchHistory();}
    if(action==='pin' && typeof value==='boolean'){store.pin(id,value);chat.touchHistory();}
    if(action==='delete') {
      await chat.removeChat(id,()=>store.deleteChat(id));
    }
    chat.notify();
  });
  ipcMain.handle("chat:snapshot", (event) => {
    if (trusted(event)) return chat.snapshot();
  });
  ipcMain.handle("chat:send", (event, text: unknown, ids: unknown = []) => {
    if (trusted(event) && typeof text === "string" && text.length <= 100_000 && Array.isArray(ids) && ids.length <= 10) {
      const files = ids.map(id => attachments.files.get(String(id)));
      if (files.some(f => !f)) throw new Error("Adjunto desconocido");
      const before = chat.snapshot().messages.filter(m => m.role === "user").length;
      chat.send(text, files.filter(f => f !== undefined));
      if (chat.snapshot().messages.filter(m => m.role === "user").length === before) throw new Error("No se pudo enviar el mensaje");
    }
  });
  ipcMain.handle("chat:stop", (event) => {
    if (trusted(event)) chat.stop();
  });
  ipcMain.handle("chat:new", (event) => {
    if (trusted(event)) chat.newChat();
  });
  ipcMain.handle("chat:select", (event, id: unknown) => {
    if (trusted(event) && typeof id === "string") chat.selectChat(id);
  });
  ipcMain.handle("chat:update", (event, options: unknown) => {
    if (!trusted(event) || !options || typeof options !== "object") return;
    const value = options as Record<string, unknown>;
    chat.updateChat({
      ...(typeof value.model === "string" ? { model: value.model } : {}),
      ...(typeof value.webSearch === "boolean" ? { webSearch: value.webSearch } : {}),
      ...(typeof value.effort === "string" && /^[a-z0-9_-]{1,40}$/i.test(value.effort) ? { effort: value.effort } : {}),
    });
  });
  ipcMain.handle("settings:open", (event) => { if (trusted(event)) return showSettingsNotice(panel); });
  ipcMain.handle("models:refresh", (event) => {
    // Called on every appearance: respect the ten-minute catalog cache so other providers' CLIs are not
    // started and stopped each time the bar opens. Settings keeps an explicit forced refresh.
    if (trusted(event)) { void chat.catalog.refresh().catch(() => {}); }
  });
  ipcMain.handle("models:favorite", (event, key: unknown) => {
    if (trusted(event) && typeof key === "string") chat.catalog.favorite(key);
  });
  ipcMain.handle("chat:retry", (event) => { if (trusted(event)) chat.retry(); });
  ipcMain.handle("chat:edit", (event, text: unknown) => {
    if (trusted(event) && typeof text === "string" && text.length <= 100_000) chat.edit(text);
  });
  ipcMain.handle("chat:other", (event, key: unknown, effort: unknown) => {
    if (trusted(event) && typeof key === "string" && (effort === undefined || typeof effort === "string")) chat.askOther(key, effort);
  });
  ipcMain.on("window:hide", (event) => {
    if (trusted(event)) panel.hide();
  });
  ipcMain.on("window:ready", (event) => {
    if (trusted(event)) panel.rendererReady();
  });
  ipcMain.on("window:pointer-moved", event => { if (trusted(event)) panel.pointerMoved(); });
  ipcMain.on("window:regions", (event, regions, opacity = 1) => {
    if (trusted(event) && Array.isArray(regions) && regions.length <= 20 && regions.every(r => r && ['left','top','right','bottom'].every(k => Number.isFinite(r[k])))) panel.setRegions(regions, Number.isFinite(opacity) ? Math.max(0, Math.min(1, opacity)) : 1);
  });
  ipcMain.on("window:beginResize", (event,edge) => {if(trusted(event) && typeof edge==='string' && /^(n|s|e|w|ne|nw|se|sw)$/.test(edge)) panel.beginResize(edge);});
  ipcMain.on("window:resize", (event,dx,dy) => {if(trusted(event) && Number.isFinite(dx) && Number.isFinite(dy)) panel.resize(dx,dy);});
  ipcMain.on("window:endResize", event => {if(trusted(event))panel.endResize();});
  ipcMain.on("window:toggleFill", event => {if(trusted(event))panel.toggleFill();});
  ipcMain.on("window:beginMoveCard", event => { if (trusted(event)) panel.beginMoveCard(); });
  ipcMain.on("window:endMoveCard", event => { if (trusted(event)) panel.endMoveCard(); });
  ipcMain.on("window:moveCard", (event, dx, dy) => { if(trusted(event) && Number.isFinite(dx) && Number.isFinite(dy)) panel.moveCard(dx,dy); });
  ipcMain.on("window:layout", (event, height, history, collapsed) => {
    if (trusted(event) && Number.isFinite(height) && height >= 90 && height <= 680 && typeof history === 'boolean') panel.layout(height, history, undefined, collapsed === true);
  });
  ipcMain.on("window:attachments", (event, present: unknown) => {
    if (trusted(event) && typeof present === "boolean") panel.setAttachmentState(present);
  });
  ipcMain.on("window:setPinned", (event, pinned: unknown) => {
    if (trusted(event) && typeof pinned === "boolean") panel.setPinned(pinned);
  });
}
