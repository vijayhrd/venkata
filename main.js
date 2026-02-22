const { app, BrowserWindow, Menu, shell, dialog, ipcMain, safeStorage } = require("electron");
const path = require("path");
const fs = require("fs");
const https = require("https");

const isMac = process.platform === "darwin";
const isWin = process.platform === "win32";
const isLinux = process.platform === "linux";
const isDev = !app.isPackaged;
const DEV_URL = "http://localhost:5173";
let mainWindow;

// ─── Settings ───────────────────────────────────────────────────────────────
const settingsPath = path.join(app.getPath("userData"), "venkata-settings.json");
function loadSettings() {
  try {
    if (fs.existsSync(settingsPath)) {
      const data = JSON.parse(fs.readFileSync(settingsPath, "utf-8"));
      if (data._ek && safeStorage.isEncryptionAvailable()) {
        try { data.apiKey = safeStorage.decryptString(Buffer.from(data._ek, "base64")); } catch(e) { data.apiKey = ""; }
      }
      delete data._ek;
      return data;
    }
  } catch(e) {}
  return {};
}
function saveSettings(s) {
  try {
    const d = { ...s };
    if (d.apiKey && safeStorage.isEncryptionAvailable()) d._ek = safeStorage.encryptString(d.apiKey).toString("base64");
    delete d.apiKey;
    fs.writeFileSync(settingsPath, JSON.stringify(d, null, 2), "utf-8");
  } catch(e) {}
}

// ─── Single Instance ────────────────────────────────────────────────────────
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) { app.quit(); }
else {
  app.on("second-instance", (ev, cl) => {
    if (mainWindow) { if (mainWindow.isMinimized()) mainWindow.restore(); mainWindow.focus();
      const fp = cl.find(a => a.endsWith(".py") || a.endsWith(".txt"));
      if (fp && fs.existsSync(fp)) openFileInWindow(fp);
    }
  });
}

// ─── Window ─────────────────────────────────────────────────────────────────
function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1400, height: 900, minWidth: 800, minHeight: 500,
    backgroundColor: "#1a1b26",
    titleBarStyle: isMac ? "hiddenInset" : "default",
    frame: true,
    trafficLightPosition: isMac ? { x: 12, y: 12 } : undefined,
    webPreferences: { preload: path.join(__dirname, "preload.js"), contextIsolation: true, nodeIntegration: false, sandbox: false },
    show: false,
  });
  mainWindow.once("ready-to-show", () => mainWindow.show());
  if (isDev) mainWindow.loadURL(DEV_URL);
  else mainWindow.loadFile(path.join(__dirname, "dist", "index.html"));
}

function openFileInWindow(fp) {
  try { mainWindow?.webContents.send("menu:openFile", { filePath: fp, name: path.basename(fp), content: fs.readFileSync(fp, "utf-8") }); } catch(e) {}
}

// ─── Menu ───────────────────────────────────────────────────────────────────
function buildMenu() {
  const mod = isMac ? "Cmd" : "Ctrl";
  const send = (ch) => () => mainWindow?.webContents.send(ch);
  const fileMenu = { label: "File", submenu: [
    { label: "New File", accelerator: `${mod}+N`, click: send("menu:newFile") },
    { label: "Open File...", accelerator: `${mod}+O`, click: async () => {
      const r = await dialog.showOpenDialog(mainWindow, { properties: ["openFile"],
        filters: [{ name: "Python", extensions: ["py"] }, { name: "Text", extensions: ["txt","md","json","csv","yml","yaml","toml"] }, { name: "All", extensions: ["*"] }] });
      if (!r.canceled && r.filePaths[0]) openFileInWindow(r.filePaths[0]);
    }},
    { label: "Open Folder...", accelerator: `${mod}+Shift+O`, click: async () => {
      const r = await dialog.showOpenDialog(mainWindow, { properties: ["openDirectory"] });
      if (!r.canceled && r.filePaths[0]) mainWindow?.webContents.send("menu:openFolder", r.filePaths[0]);
    }},
    { type: "separator" },
    { label: "Save", accelerator: `${mod}+S`, click: send("menu:save") },
    { label: "Save As...", accelerator: `${mod}+Shift+S`, click: send("menu:saveAs") },
    { type: "separator" },
    { label: "Settings", accelerator: `${mod}+,`, click: send("menu:settings") },
    { type: "separator" },
    { label: "Close Tab", accelerator: `${mod}+W`, click: send("menu:closeTab") },
    ...(isMac ? [] : [{ type: "separator" }, { role: "quit" }]),
  ]};
  const editMenu = { label: "Edit", submenu: [
    { role: "undo" }, { role: "redo" }, { type: "separator" },
    { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" },
    { type: "separator" },
    { label: "Find", accelerator: `${mod}+F`, click: send("menu:find") },
  ]};
  const runMenu = { label: "Run", submenu: [
    { label: "Run Python", accelerator: `${mod}+Enter`, click: send("menu:run") },
    { label: "Clear Terminal", accelerator: `${mod}+K`, click: send("menu:clearTerminal") },
  ]};
  const viewMenu = { label: "View", submenu: [
    { label: "Toggle Sidebar", accelerator: `${mod}+B`, click: send("menu:toggleSidebar") },
    { type: "separator" },
    { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" },
    { type: "separator" }, { role: "togglefullscreen" }, { type: "separator" }, { role: "toggleDevTools" },
  ]};
  const windowMenu = { label: "Window", submenu: [{ role: "minimize" }, { role: "zoom" }, ...(isMac ? [{ type: "separator" }, { role: "front" }] : [{ role: "close" }])] };
  const helpMenu = { label: "Help", submenu: [{ label: "Venkata Docs", click: () => shell.openExternal("https://github.com/venkata/venkata") }] };
  const t = [];
  if (isMac) t.push({ label: "Venkata", submenu: [{ role: "about" }, { type: "separator" }, { role: "services" }, { type: "separator" }, { role: "hide" }, { role: "hideOthers" }, { role: "unhide" }, { type: "separator" }, { role: "quit" }] });
  t.push(fileMenu, editMenu, runMenu, viewMenu, windowMenu, helpMenu);
  Menu.setApplicationMenu(Menu.buildFromTemplate(t));
}

// ─── IPC ────────────────────────────────────────────────────────────────────
ipcMain.handle("dialog:saveFile", async (ev, { content, defaultName }) => {
  const r = await dialog.showSaveDialog(mainWindow, { defaultPath: defaultName, filters: [{ name: "Python", extensions: ["py"] }, { name: "Text", extensions: ["txt"] }, { name: "All", extensions: ["*"] }] });
  if (!r.canceled && r.filePath) { try { fs.writeFileSync(r.filePath, content, "utf-8"); return { success: true, filePath: r.filePath }; } catch(e) { return { success: false, error: e.message }; } }
  return { success: false, canceled: true };
});
ipcMain.handle("dialog:writeFile", async (ev, { filePath, content }) => {
  try { fs.writeFileSync(filePath, content, "utf-8"); return { success: true }; } catch(e) { return { success: false, error: e.message }; }
});
ipcMain.handle("dialog:openFolder", async () => {
  const r = await dialog.showOpenDialog(mainWindow, { properties: ["openDirectory"] });
  if (!r.canceled && r.filePaths[0]) return { success: true, folderPath: r.filePaths[0] };
  return { success: false };
});

// Folder tree
ipcMain.handle("fs:readDirectory", async (ev, fp) => {
  function rd(dir, depth = 0) {
    if (depth > 6) return [];
    try {
      return fs.readdirSync(dir, { withFileTypes: true })
        .filter(e => !e.name.startsWith(".") && !["node_modules","__pycache__",".git","venv",".venv","env","dist","build",".idea",".vscode","__MACOSX"].includes(e.name))
        .sort((a, b) => (a.isDirectory() === b.isDirectory()) ? a.name.localeCompare(b.name) : a.isDirectory() ? -1 : 1)
        .map(e => ({ name: e.name, path: path.join(dir, e.name), isDir: e.isDirectory(), children: e.isDirectory() ? rd(path.join(dir, e.name), depth + 1) : undefined }));
    } catch(e) { return []; }
  }
  return { name: path.basename(fp), path: fp, isDir: true, children: rd(fp) };
});
ipcMain.handle("fs:readFile", async (ev, fp) => {
  try { return { success: true, content: fs.readFileSync(fp, "utf-8"), name: path.basename(fp) }; } catch(e) { return { success: false, error: e.message }; }
});
ipcMain.handle("fs:createFile", async (ev, fp) => {
  try { fs.writeFileSync(fp, "", "utf-8"); return { success: true }; } catch(e) { return { success: false, error: e.message }; }
});
ipcMain.handle("fs:createFolder", async (ev, fp) => {
  try { fs.mkdirSync(fp, { recursive: true }); return { success: true }; } catch(e) { return { success: false, error: e.message }; }
});
ipcMain.handle("fs:delete", async (ev, fp) => {
  try { fs.rmSync(fp, { recursive: true, force: true }); return { success: true }; } catch(e) { return { success: false, error: e.message }; }
});
ipcMain.handle("fs:rename", async (ev, { oldPath, newPath }) => {
  try { fs.renameSync(oldPath, newPath); return { success: true }; } catch(e) { return { success: false, error: e.message }; }
});

// Settings
ipcMain.handle("settings:load", () => loadSettings());
ipcMain.handle("settings:save", (ev, s) => { saveSettings(s); return { success: true }; });

// AI
ipcMain.handle("ai:chat", async (ev, { apiKey, messages, system, model, maxTokens }) => {
  return new Promise(resolve => {
    const body = JSON.stringify({ model: model || "claude-sonnet-4-20250514", max_tokens: maxTokens || 1024, system: system || "You are a helpful Python coding assistant.", messages });
    const req = https.request({ hostname: "api.anthropic.com", path: "/v1/messages", method: "POST",
      headers: { "Content-Type": "application/json", "x-api-key": apiKey, "anthropic-version": "2023-06-01", "Content-Length": Buffer.byteLength(body) },
    }, res => {
      let d = "";
      res.on("data", c => d += c);
      res.on("end", () => {
        try { const p = JSON.parse(d); resolve(p.content ? { success: true, text: p.content.map(b => b.text || "").join("") } : { success: false, error: p.error?.message || "API error" }); }
        catch(e) { resolve({ success: false, error: "Parse error" }); }
      });
    });
    req.on("error", e => resolve({ success: false, error: e.message }));
    req.setTimeout(60000, () => { req.destroy(); resolve({ success: false, error: "Timeout" }); });
    req.write(body); req.end();
  });
});

ipcMain.handle("get-platform", () => ({ platform: process.platform, isMac, isWin, isLinux }));

// ─── Lifecycle ──────────────────────────────────────────────────────────────
app.whenReady().then(() => { buildMenu(); createWindow(); app.on("activate", () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); }); });
app.on("window-all-closed", () => { if (!isMac) app.quit(); });
app.on("open-file", (ev, fp) => { ev.preventDefault(); if (mainWindow) openFileInWindow(fp); else app.whenReady().then(() => setTimeout(() => openFileInWindow(fp), 500)); });
if (isWin) { const fp = process.argv.find(a => a.endsWith(".py") || a.endsWith(".txt")); if (fp && fs.existsSync(fp)) app.whenReady().then(() => setTimeout(() => openFileInWindow(fp), 500)); }
