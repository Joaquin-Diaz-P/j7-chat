import { contextBridge, ipcRenderer, webUtils } from "electron";
import type {
  J7Api,
  ChatEnvelope,
  ChatSnapshot,
  PanelState,
} from "../shared/ipc.js";
function subscribe<T>(channel: string, callback: (value: T) => void) {
  const listener = (_event: Electron.IpcRendererEvent, value: T) =>
    callback(value);
  ipcRenderer.on(channel, listener);
  return () => {
    ipcRenderer.removeListener(channel, listener);
  };
}
const api: J7Api = {
 settingsOpenUrl:id=>ipcRenderer.invoke("settings:open-url",id),
 connectionsData:()=>ipcRenderer.invoke('connections:data'),
 connectionsLogin:id=>ipcRenderer.invoke('connections:login',id),
 connectionsCancel:id=>ipcRenderer.invoke('connections:cancel',id),
 connectionsCode:(id,code)=>ipcRenderer.invoke('connections:code',id,code),
 connectionsLogout:id=>ipcRenderer.invoke('connections:logout',id),
 connectionsOpenLoginUrl:id=>ipcRenderer.invoke('connections:open-login-url',id),
 onConnectionsChanged:callback=>subscribe('connections:changed',callback),
 settingsStartHex:()=>ipcRenderer.invoke("settings:start-hex"),
 settingsRelaunch:()=>ipcRenderer.invoke("settings:relaunch"),
 onSettingsSection:callback=>subscribe("settings:section",callback),
 settingsData:()=>ipcRenderer.invoke("settings:data"),
 saveSettings:value=>ipcRenderer.invoke("settings:save",value),
 settingsModel:(key,favorite)=>ipcRenderer.invoke("settings:model",key,favorite),
 settingsRefresh:(force=true)=>ipcRenderer.invoke("settings:refresh",force),
 settingsPermission:kind=>ipcRenderer.invoke("settings:permission",kind),
  history: (query,offset)=>ipcRenderer.invoke("history:list",query,offset),
  historyAction: (action,id,value)=>ipcRenderer.invoke("history:action",action,id,value),
  captureAction: action => ipcRenderer.invoke("capture:action", action),
  onCapture: callback => subscribe("capture:event", callback),
  snapshot: () => ipcRenderer.invoke("chat:snapshot"),
  send: (text, ids) => ipcRenderer.invoke("chat:send", text, ids),
  filePath: file => webUtils.getPathForFile(file),
  imageAction: (action, url) => ipcRenderer.invoke("image:action", action, url),
  registerArtifact: html => ipcRenderer.invoke("artifact:register", html),
  releaseArtifact: url => ipcRenderer.invoke("artifact:release", url),
  openArtifactLink: url => ipcRenderer.invoke("artifact:link", url),
  attachments: (action, value, count = 0) => ipcRenderer.invoke("attachments:action", action, value, count),
  stop: () => ipcRenderer.invoke("chat:stop"),
  newChat: () => ipcRenderer.invoke("chat:new"),
  selectChat: (id) => ipcRenderer.invoke("chat:select", id),
  updateChat: (options) => ipcRenderer.invoke("chat:update", options),
  openSettings: () => ipcRenderer.invoke("settings:open"),
  refreshModels: () => ipcRenderer.invoke("models:refresh"),
  favorite: (model) => ipcRenderer.invoke("models:favorite", model),
  retry: () => ipcRenderer.invoke("chat:retry"),
  edit: (text) => ipcRenderer.invoke("chat:edit", text),
  askOther: (model, effort) => ipcRenderer.invoke("chat:other", model, effort),
  onHiding: callback => subscribe("window:hiding", callback),
  setRegions: (regions, opacity = 1) => ipcRenderer.send("window:regions", regions, opacity),
  pointerMoved: () => ipcRenderer.send("window:pointer-moved"),
  beginResize: edge => ipcRenderer.send("window:beginResize",edge),
  resize: (dx,dy) => ipcRenderer.send("window:resize",dx,dy),
  endResize: () => ipcRenderer.send("window:endResize"),
  toggleFill: () => ipcRenderer.send("window:toggleFill"),
  beginMoveCard: () => ipcRenderer.send("window:beginMoveCard"),
  moveCard: (dx,dy) => ipcRenderer.send("window:moveCard",dx,dy),
  endMoveCard: () => ipcRenderer.send("window:endMoveCard"),
  layout: (height, history, collapsed) => ipcRenderer.send("window:layout", height, history, collapsed === true),
  hide: () => ipcRenderer.send("window:hide"),
  ready: () => ipcRenderer.send("window:ready"),
  setAttachmentState: present => ipcRenderer.send("window:attachments", present),
  setPinned: (pinned) => ipcRenderer.send("window:setPinned", pinned),
  onChat: (callback) => subscribe<ChatEnvelope>("chat:event", callback),
  onSnapshot: (callback) => subscribe<ChatSnapshot>("chat:snapshot", callback),
  onPanel: (callback) => subscribe<PanelState>("window:state", callback),
};
contextBridge.exposeInMainWorld("j7", api);
