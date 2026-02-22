# 🐍 PyEdit — Cross-Platform Python Text Editor

A native Python text editor with integrated code execution for **macOS** and **Windows** (and Linux).
Built with Electron + React + Pyodide. Python runs entirely in the browser via WebAssembly.

---

## Quick Start

```bash
# Prerequisites: Node.js >= 18
# Download from https://nodejs.org

cd pyedit-app
npm install
npm run dev       # Launch in dev mode (hot-reload)
```

---

## 🍎 Build macOS Installer (.dmg)

### Step 1: Generate icons

```bash
# Option A: Auto-generate a default icon
npm install sharp png-to-ico --no-save
node scripts/generate-icons.js

# Option B: Use your own 1024x1024 PNG
node scripts/generate-icons.js --from my-icon.png
```

### Step 2: Build

```bash
npm run build:mac
```

### Output

```
release/
├── PyEdit-1.0.0-mac-universal.dmg    ← Drag-to-install
├── PyEdit-1.0.0-mac-universal.zip    ← Portable
└── mac-universal/
    └── PyEdit.app                     ← Raw app bundle
```

### Install
1. Open the `.dmg`
2. Drag **PyEdit** → **Applications**
3. Launch from Spotlight: `⌘+Space → "PyEdit"`

> **First launch warning:** Right-click → Open → Open to bypass Gatekeeper.
> Or run: `xattr -cr /Applications/PyEdit.app`

---

## 🪟 Build Windows Installer (.exe)

### On Windows

```powershell
# In PowerShell or Command Prompt
cd pyedit-app
npm install
npm run build:win
```

### Output

```
release/
├── PyEdit-1.0.0-win-x64.exe         ← NSIS installer (recommended)
├── PyEdit-1.0.0-Portable.exe        ← No-install portable version
└── win-unpacked/
    └── PyEdit.exe                     ← Raw executable
```

### NSIS Installer Features
- Custom install directory
- Desktop shortcut
- Start Menu shortcut
- Uninstaller in Add/Remove Programs
- File associations for `.py` and `.txt`

### Cross-compile Windows from macOS

```bash
# Install Wine (needed to build .exe on macOS)
brew install --cask wine-stable

# Then build
npm run build:win
```

### Cross-compile from Linux

```bash
sudo apt install wine64
npm run build:win
```

### Windows MSI Installer (alternative)

```bash
npm run build:win-msi
```

> **Note:** MSI builds only work on Windows (requires WiX toolset).

---

## 🐧 Build Linux Packages

```bash
# AppImage (universal, no install needed)
npm run build:linux-appimage

# Debian package (.deb for Ubuntu/Debian)
npm run build:linux-deb

# Both
npm run build:linux
```

### Output

```
release/
├── PyEdit-1.0.0.AppImage            ← Run directly: chmod +x && ./PyEdit.AppImage
└── pyedit_1.0.0_amd64.deb           ← Install: sudo dpkg -i pyedit.deb
```

---

## 🌍 Build All Platforms at Once

```bash
npm run build:all    # macOS + Windows
```

> **Requirements for cross-compilation:**
> | Building | From macOS | From Windows | From Linux |
> |----------|-----------|-------------|-----------|
> | macOS .dmg | ✅ Native | ❌ | ❌ |
> | Windows .exe | ✅ (needs Wine) | ✅ Native | ✅ (needs Wine) |
> | Linux .AppImage | ✅ | ❌ | ✅ Native |

---

## 🌐 Deploy as Web App (no install)

The editor also works as a standalone web app:

```bash
# Build static files
npx vite build

# Deploy anywhere:
vercel                              # Vercel (zero-config)
netlify deploy --prod --dir=dist    # Netlify
npx gh-pages -d dist                # GitHub Pages
python3 -m http.server 8080 -d dist # Local
```

---

## 📂 Project Structure

```
pyedit-app/
├── main.js                 # Electron main process (cross-platform)
├── preload.js              # Secure IPC bridge
├── package.json            # Build configs for all platforms
├── vite.config.js          # Vite bundler
├── index.html              # Entry point
├── entitlements.mac.plist  # macOS code signing entitlements
├── LICENSE                 # MIT (shown in Windows installer)
├── src/
│   ├── main.jsx            # React entry
│   └── App.jsx             # Editor (auto-detects Mac/Win/Linux)
├── scripts/
│   └── generate-icons.js   # Icon generator for all platforms
├── assets/                 # Generated icons go here
│   ├── icon.icns           # macOS
│   ├── icon.ico            # Windows
│   └── icons/              # Linux (multiple sizes)
└── release/                # Build output
```

---

## ⌨️ Keyboard Shortcuts

Shortcuts automatically adapt — **⌘ on Mac, Ctrl on Windows/Linux**.

| Shortcut | Action |
|----------|--------|
| `Mod+Enter` | Run Python file |
| `Mod+S` | Save |
| `Mod+Shift+S` | Save As |
| `Mod+O` | Open file |
| `Mod+N` | New file |
| `Mod+W` | Close tab |
| `Mod+B` | Toggle sidebar |
| `Mod+F` | Find |
| `Mod+/` | Toggle comment |
| `Mod+D` | Duplicate line |
| `Mod+K` | Clear terminal |
| `Tab` | Insert 4 spaces |
| `Shift+Tab` | Outdent |

---

## 🎨 Custom App Icon

```bash
# Generate from your own 1024x1024 PNG:
node scripts/generate-icons.js --from path/to/your-icon.png

# This creates:
#   assets/icon.icns  → macOS app icon
#   assets/icon.ico   → Windows app icon + installer
#   assets/icons/*.png → Linux desktop icons
```

**Manual macOS icon** (without the script):

```bash
mkdir icon.iconset
sips -z 512 512 icon.png --out icon.iconset/icon_512x512.png
sips -z 1024 1024 icon.png --out icon.iconset/icon_512x512@2x.png
# ... (see script for all sizes)
iconutil -c icns icon.iconset -o assets/icon.icns
```

---

## 🔧 Troubleshooting

### macOS: "App can't be opened"

```bash
xattr -cr /Applications/PyEdit.app
```

### macOS: Build fails on Apple Silicon

```bash
softwareupdate --install-rosetta
rm -rf node_modules && npm install
npm run build:mac
```

### Windows: SmartScreen warning

First-time run may show "Windows protected your PC." Click **More info → Run anyway**. This happens because the app isn't code-signed. To remove this warning, you need a code signing certificate ($200-400/year from providers like DigiCert or Sectigo).

### Windows: Build fails

```powershell
# Ensure Visual Studio Build Tools are installed
npm install --global windows-build-tools

# Clean rebuild
Remove-Item -Recurse node_modules, dist, release
npm install
npm run build:win
```

### Pyodide won't load

Ensure internet connectivity on first run. Pyodide (Python runtime) is loaded from CDN. After first load, it's cached.

---

## 🔐 Code Signing (for distribution)

### macOS (Apple Developer Account — $99/year)

```bash
# 1. Set environment variables
export CSC_NAME="Developer ID Application: Your Name (TEAM_ID)"

# 2. For notarization
export APPLE_ID="your@email.com"
export APPLE_APP_SPECIFIC_PASSWORD="xxxx-xxxx-xxxx-xxxx"
export APPLE_TEAM_ID="YOUR_TEAM_ID"

# 3. Build (electron-builder handles signing automatically)
npm run build:mac
```

### Windows (Code Signing Certificate)

```powershell
# Set environment variables
$env:CSC_LINK = "path/to/certificate.pfx"
$env:CSC_KEY_PASSWORD = "your-password"

# Build
npm run build:win
```

---

## 📦 Tech Stack

| Component | Technology |
|-----------|------------|
| Desktop Shell | Electron 28 |
| UI Framework | React 18 |
| Bundler | Vite 5 |
| Python Runtime | Pyodide 0.24 (WASM) |
| macOS Installer | DMG (electron-builder) |
| Windows Installer | NSIS (electron-builder) |
| Linux Installer | AppImage / .deb |
| Theme | Tokyo Night |

---

## License

MIT
