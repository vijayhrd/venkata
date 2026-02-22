const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  // File ops
  saveFile: (data) => ipcRenderer.invoke("dialog:saveFile", data),
  writeFile: (data) => ipcRenderer.invoke("dialog:writeFile", data),
  openFolder: () => ipcRenderer.invoke("dialog:openFolder"),

  // Folder ops
  readDirectory: (path) => ipcRenderer.invoke("fs:readDirectory", path),
  readFile: (path) => ipcRenderer.invoke("fs:readFile", path),
  createFile: (path) => ipcRenderer.invoke("fs:createFile", path),
  createFolder: (path) => ipcRenderer.invoke("fs:createFolder", path),
  deleteItem: (path) => ipcRenderer.invoke("fs:delete", path),
  renameItem: (data) => ipcRenderer.invoke("fs:rename", data),

  // Settings
  loadSettings: () => ipcRenderer.invoke("settings:load"),
  saveSettings: (s) => ipcRenderer.invoke("settings:save", s),

  // AI
  aiChat: (data) => ipcRenderer.invoke("ai:chat", data),

  // Platform
  getPlatform: () => ipcRenderer.invoke("get-platform"),
  platform: process.platform,
  isMac: process.platform === "darwin",
  isWin: process.platform === "win32",

  // Menu events
  onNewFile: (cb) => ipcRenderer.on("menu:newFile", cb),
  onOpenFile: (cb) => ipcRenderer.on("menu:openFile", (_, data) => cb(data)),
  onOpenFolder: (cb) => ipcRenderer.on("menu:openFolder", (_, path) => cb(path)),
  onSave: (cb) => ipcRenderer.on("menu:save", cb),
  onSaveAs: (cb) => ipcRenderer.on("menu:saveAs", cb),
  onCloseTab: (cb) => ipcRenderer.on("menu:closeTab", cb),
  onRun: (cb) => ipcRenderer.on("menu:run", cb),
  onFind: (cb) => ipcRenderer.on("menu:find", cb),
  onToggleSidebar: (cb) => ipcRenderer.on("menu:toggleSidebar", cb),
  onClearTerminal: (cb) => ipcRenderer.on("menu:clearTerminal", cb),
  onSettings: (cb) => ipcRenderer.on("menu:settings", cb),
  onCommandPalette: (cb) => ipcRenderer.on("menu:commandPalette", cb),
  removeAllListeners: (ch) => ipcRenderer.removeAllListeners(ch),
});
