#!/usr/bin/env bash
set -euo pipefail

# ═══════════════════════════════════════════════════════════════════════════════
#  Venkata Editor — Build, Package & Distribute
# ═══════════════════════════════════════════════════════════════════════════════
#
#  Usage:
#    ./build.sh              # Build all platforms
#    ./build.sh mac          # macOS only (.dmg + .zip)
#    ./build.sh win          # Windows only (.exe + portable)
#    ./build.sh linux        # Linux only (.AppImage + .deb)
#    ./build.sh release      # Build all + create GitHub release
#    ./build.sh icons        # Generate icons only
#    ./build.sh ci           # Generate GitHub Actions workflow only
#
# ═══════════════════════════════════════════════════════════════════════════════

APP_NAME="Venkata"
VERSION=$(node -p "require('./package.json').version")
DIR="$(cd "$(dirname "$0")" && pwd)"
RELEASE_DIR="$DIR/release"

RED='\033[0;31m'; GREEN='\033[0;32m'; YELLOW='\033[1;33m'; CYAN='\033[0;36m'; BOLD='\033[1m'; NC='\033[0m'
log()  { echo -e "${CYAN}[${APP_NAME}]${NC} $1"; }
ok()   { echo -e "${GREEN}  ✅ $1${NC}"; }
warn() { echo -e "${YELLOW}  ⚠️  $1${NC}"; }
err()  { echo -e "${RED}  ❌ $1${NC}"; exit 1; }
step() { echo -e "\n${BOLD}━━━ $1 ━━━${NC}"; }

OS="$(uname -s)"
case "$OS" in
  Darwin*)  HOST="mac";;
  Linux*)   HOST="linux";;
  MINGW*|MSYS*|CYGWIN*) HOST="win";;
  *)        HOST="unknown";;
esac

# ═══════════════════════════════════════════════════════════════════════════════
#  Generate App Icons
# ═══════════════════════════════════════════════════════════════════════════════
generate_icons() {
  step "Generating App Icons"
  mkdir -p assets/icons

  if [ ! -f "assets/icon-source.png" ]; then
    log "No assets/icon-source.png — generating SVG icon..."
    cat > assets/icon-source.svg << 'SVGEOF'
<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#7aa2f7"/>
      <stop offset="100%" style="stop-color:#bb9af7"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" rx="200" fill="url(#bg)"/>
  <text x="512" y="440" text-anchor="middle" font-family="SF Pro Display,Helvetica,Arial" font-size="360" font-weight="700" fill="white">V</text>
  <text x="512" y="700" text-anchor="middle" font-family="SF Mono,Menlo,monospace" font-size="120" font-weight="500" fill="rgba(255,255,255,0.8)">&lt;/&gt;</text>
</svg>
SVGEOF

    if command -v convert &>/dev/null; then
      convert -background none -density 300 assets/icon-source.svg -resize 1024x1024 assets/icon-source.png 2>/dev/null
      ok "Generated icon via ImageMagick"
    elif command -v rsvg-convert &>/dev/null; then
      rsvg-convert -w 1024 -h 1024 assets/icon-source.svg > assets/icon-source.png 2>/dev/null
      ok "Generated icon via rsvg-convert"
    elif command -v sips &>/dev/null && [ "$HOST" = "mac" ]; then
      warn "Cannot convert SVG with sips. Install ImageMagick: brew install imagemagick"
      warn "Or provide your own 1024x1024 PNG at assets/icon-source.png"
      return
    else
      warn "No image tools found. Provide assets/icon-source.png (1024x1024 PNG)"
      warn "Install ImageMagick: brew install imagemagick"
      return
    fi
  fi

  local SRC="assets/icon-source.png"

  if command -v convert &>/dev/null; then
    log "Generating platform icons..."
    for s in 16 32 48 64 128 256 512 1024; do
      convert "$SRC" -resize "${s}x${s}" "assets/icons/${s}x${s}.png" 2>/dev/null
    done
    ok "Linux PNGs (16-1024px)"

    convert "$SRC" -define icon:auto-resize=256,128,64,48,32,16 assets/icon.ico 2>/dev/null
    ok "Windows .ico"

    if command -v iconutil &>/dev/null && [ "$HOST" = "mac" ]; then
      local ICONSET="assets/icon.iconset"
      mkdir -p "$ICONSET"
      for s in 16 32 64 128 256 512 1024; do
        cp "assets/icons/${s}x${s}.png" "$ICONSET/icon_${s}x${s}.png"
      done
      cp "$ICONSET/icon_32x32.png" "$ICONSET/icon_16x16@2x.png"
      cp "$ICONSET/icon_64x64.png" "$ICONSET/icon_32x32@2x.png"
      cp "$ICONSET/icon_256x256.png" "$ICONSET/icon_128x128@2x.png"
      cp "$ICONSET/icon_512x512.png" "$ICONSET/icon_256x256@2x.png"
      cp "$ICONSET/icon_1024x1024.png" "$ICONSET/icon_512x512@2x.png"
      iconutil -c icns "$ICONSET" -o assets/icon.icns 2>/dev/null
      rm -rf "$ICONSET"
      ok "macOS .icns"
    fi
  elif command -v sips &>/dev/null && [ "$HOST" = "mac" ]; then
    log "Generating icons with sips..."
    for s in 16 32 48 64 128 256 512 1024; do
      sips -z "$s" "$s" "$SRC" --out "assets/icons/${s}x${s}.png" &>/dev/null
    done
    ok "Linux PNGs"

    if command -v iconutil &>/dev/null; then
      local ICONSET="assets/icon.iconset"
      mkdir -p "$ICONSET"
      for s in 16 32 64 128 256 512 1024; do
        cp "assets/icons/${s}x${s}.png" "$ICONSET/icon_${s}x${s}.png"
      done
      cp "$ICONSET/icon_32x32.png" "$ICONSET/icon_16x16@2x.png"
      cp "$ICONSET/icon_64x64.png" "$ICONSET/icon_32x32@2x.png"
      cp "$ICONSET/icon_256x256.png" "$ICONSET/icon_128x128@2x.png"
      cp "$ICONSET/icon_512x512.png" "$ICONSET/icon_256x256@2x.png"
      cp "$ICONSET/icon_1024x1024.png" "$ICONSET/icon_512x512@2x.png"
      iconutil -c icns "$ICONSET" -o assets/icon.icns 2>/dev/null
      rm -rf "$ICONSET"
      ok "macOS .icns"
    fi
    warn "Install ImageMagick for .ico: brew install imagemagick"
  else
    warn "No image tools found. Install: brew install imagemagick"
  fi

  ok "Icons done"
}

# ═══════════════════════════════════════════════════════════════════════════════
#  Install Dependencies
# ═══════════════════════════════════════════════════════════════════════════════
install_deps() {
  step "Installing Dependencies"
  if [ ! -d "node_modules" ] || [ ! -d "node_modules/electron" ]; then
    npm install
    ok "npm install complete"
  else
    ok "Dependencies already installed"
  fi
}

# ═══════════════════════════════════════════════════════════════════════════════
#  Build Frontend
# ═══════════════════════════════════════════════════════════════════════════════
build_frontend() {
  step "Building Frontend (Vite)"
  npx vite build
  ok "Frontend built"
}

# ═══════════════════════════════════════════════════════════════════════════════
#  Package with Electron Builder
# ═══════════════════════════════════════════════════════════════════════════════
build_mac() {
  step "Packaging for macOS"
  if [ "$HOST" != "mac" ]; then
    warn "macOS builds require macOS. Skipping. Use GitHub Actions instead."
    return
  fi
  npx electron-builder --mac --publish never
  ok "macOS done"
}

build_win() {
  step "Packaging for Windows"
  if [ "$HOST" = "linux" ] && ! command -v wine &>/dev/null; then
    warn "Windows cross-compile needs Wine. Skipping. Use GitHub Actions instead."
    return
  fi
  npx electron-builder --win --publish never
  ok "Windows done"
}

build_linux() {
  step "Packaging for Linux"
  if [ "$HOST" != "linux" ]; then
    warn "Linux builds require Linux. Skipping. Use GitHub Actions instead."
    return
  fi
  npx electron-builder --linux --publish never
  ok "Linux done"
}

# ═══════════════════════════════════════════════════════════════════════════════
#  GitHub Release
# ═══════════════════════════════════════════════════════════════════════════════
create_release() {
  step "Creating GitHub Release v${VERSION}"

  if ! command -v gh &>/dev/null; then
    err "GitHub CLI required. Install: brew install gh  then: gh auth login"
  fi

  if ! gh auth status &>/dev/null 2>&1; then
    err "Not authenticated. Run: gh auth login"
  fi

  if ! gh repo view &>/dev/null 2>&1; then
    log "No GitHub repo found. Creating..."
    gh repo create "venkata" --public --source=. --remote=origin --push
    ok "Repo created"
  fi

  # Collect release artifacts
  local FILES=()
  for ext in dmg zip exe AppImage deb rpm snap; do
    while IFS= read -r -d '' f; do
      FILES+=("$f")
    done < <(find release -name "Venkata-*.${ext}" -print0 2>/dev/null || true)
  done

  if [ ${#FILES[@]} -eq 0 ]; then
    err "No release artifacts found in release/. Run ./build.sh first."
  fi

  log "Found ${#FILES[@]} artifacts to upload"

  # Write release notes to temp file
  local NOTES_FILE
  NOTES_FILE=$(mktemp)
  cat > "$NOTES_FILE" << NOTESEOF
## ${APP_NAME} v${VERSION}

**Free AI-Powered Python Editor**

### Features
- Run Python in-browser (Pyodide 3.11)
- AI Assistant & inline code generation (bring your own Anthropic key)
- 5 themes, Zen mode, variable inspector
- Project/folder system, multi-tab editing
- Package manager, smart snippets, Jupyter export
- Zero React re-renders while typing

### Downloads

| Platform | File |
|----------|------|
| macOS | Venkata-${VERSION}-mac-universal.dmg |
| Windows | Venkata-${VERSION}-win-x64.exe |
| Windows Portable | Venkata-${VERSION}-Portable.exe |
| Linux | Venkata-${VERSION}-linux-x64.AppImage |
| Linux (Debian) | Venkata-${VERSION}-linux-x64.deb |

### First Run Notes
- **macOS**: Right-click the app, click Open (first time only, bypasses Gatekeeper)
- **Windows**: Click "More info" then "Run anyway" if SmartScreen appears
- **Linux**: chmod +x Venkata-*.AppImage then run it

Free and open source. MIT License.
NOTESEOF

  log "Uploading..."
  gh release create "v${VERSION}" "${FILES[@]}" \
    --title "${APP_NAME} v${VERSION}" \
    --notes-file "$NOTES_FILE" \
    --latest

  rm -f "$NOTES_FILE"
  ok "Release published!"

  local REPO_URL
  REPO_URL=$(gh repo view --json url -q .url 2>/dev/null || echo "https://github.com")
  echo -e "\n${GREEN}${BOLD}  🎉 ${REPO_URL}/releases/tag/v${VERSION}${NC}\n"
}

# ═══════════════════════════════════════════════════════════════════════════════
#  Generate GitHub Actions CI
# ═══════════════════════════════════════════════════════════════════════════════
generate_ci() {
  step "Generating GitHub Actions Workflow"
  mkdir -p .github/workflows
  cat > .github/workflows/release.yml << 'CIEOF'
name: Build & Release

on:
  push:
    tags: ['v*']
  workflow_dispatch:

permissions:
  contents: write

jobs:
  build:
    strategy:
      matrix:
        include:
          - os: macos-latest
            platform: mac
          - os: windows-latest
            platform: win
          - os: ubuntu-latest
            platform: linux
    runs-on: ${{ matrix.os }}

    steps:
      - uses: actions/checkout@v4

      - uses: actions/setup-node@v4
        with:
          node-version: 20
          cache: 'npm'

      - name: Install dependencies
        run: npm ci

      - name: Install Linux deps
        if: matrix.platform == 'linux'
        run: sudo apt-get update && sudo apt-get install -y libgtk-3-dev libwebkit2gtk-4.0-dev librsvg2-dev

      - name: Build frontend
        run: npx vite build

      - name: Build Electron app
        run: npx electron-builder --${{ matrix.platform }} --publish never
        env:
          GH_TOKEN: ${{ secrets.GITHUB_TOKEN }}

      - name: Upload artifacts
        uses: actions/upload-artifact@v4
        with:
          name: venkata-${{ matrix.platform }}
          path: |
            release/*.dmg
            release/*.zip
            release/*.exe
            release/*.AppImage
            release/*.deb
          if-no-files-found: warn

  release:
    needs: build
    runs-on: ubuntu-latest
    if: startsWith(github.ref, 'refs/tags/v')

    steps:
      - uses: actions/checkout@v4

      - uses: actions/download-artifact@v4
        with:
          path: artifacts
          merge-multiple: true

      - name: Create Release
        uses: softprops/action-gh-release@v2
        with:
          files: artifacts/**/*
          generate_release_notes: true
          draft: false
        env:
          GITHUB_TOKEN: ${{ secrets.GITHUB_TOKEN }}
CIEOF
  ok "Created .github/workflows/release.yml"
}

# ═══════════════════════════════════════════════════════════════════════════════
#  Generate README
# ═══════════════════════════════════════════════════════════════════════════════
generate_readme() {
  cat > README.md << 'RMEOF'
# Venkata

**Free AI-Powered Python Editor** — lightweight, fast, and packed with features.

Built with Electron + React + Pyodide. Runs Python in the browser, no install needed.

## Features

- **Python Runtime** — Run code instantly with Pyodide (Python 3.11 in-browser)
- **AI Assistant** — Chat with Claude AI about your code (bring your own API key)
- **AI Code Generation** — Describe what you want, AI writes it
- **AI Error Fix** — One-click fix when code throws errors
- **Project System** — Open folders, browse files, multi-tab editing
- **5 Themes** — Tokyo Night, Dracula, Monokai, GitHub Light, Solarized Dark
- **Performance** — Zero React re-renders while typing
- **Package Manager** — Install numpy, pandas, etc. via micropip
- **Smart Snippets** — 16 templates across Basics, Data Science, Web, Patterns
- **Jupyter Export** — One-click .py to .ipynb conversion
- **Zen Mode** — Distraction-free centered editing
- **Variable Inspector** — Auto-inspect all variables after each run
- **Execution History** — Track every run with timing and status
- **Command Palette** — Quick access to all features

## Install

Download from [Releases](../../releases/latest).

| Platform | Download |
|----------|----------|
| macOS | .dmg (Universal — Intel + Apple Silicon) |
| Windows | .exe (Installer) or Portable |
| Linux | .AppImage or .deb |

## Build from Source

```bash
git clone https://github.com/YOUR_USERNAME/venkata.git
cd venkata
npm install
npm run dev          # Development with hot reload
./build.sh           # Build for your platform
./build.sh release   # Build + publish GitHub release
```

## AI Setup

1. Get an API key at https://console.anthropic.com
2. Open Settings (Cmd/Ctrl + ,)
3. Paste your key — stored encrypted locally

## License

MIT — Free forever.
RMEOF
  ok "README.md generated"
}

# ═══════════════════════════════════════════════════════════════════════════════
#  Print Summary
# ═══════════════════════════════════════════════════════════════════════════════
print_summary() {
  step "Build Summary"
  echo ""
  if [ -d "release" ]; then
    find release -name "Venkata-*" -exec ls -lh {} \; 2>/dev/null || warn "No artifacts found"
  else
    warn "No release directory. Platform-specific builds may have been skipped."
  fi
  echo ""
  ok "Done! Artifacts in release/"
  log "To publish to GitHub: ./build.sh release"
  log "Or use CI: git tag v${VERSION} && git push origin v${VERSION}"
  echo ""
}

# ═══════════════════════════════════════════════════════════════════════════════
#  Main
# ═══════════════════════════════════════════════════════════════════════════════
main() {
  echo ""
  echo -e "${BOLD}${CYAN}╔══════════════════════════════════════════╗${NC}"
  echo -e "${BOLD}${CYAN}║   ${APP_NAME} Editor — Build v${VERSION}          ║${NC}"
  echo -e "${BOLD}${CYAN}╚══════════════════════════════════════════╝${NC}"
  echo -e "  Host: ${HOST} | Node: $(node -v 2>/dev/null || echo 'not found')"
  echo ""

  local TARGET="${1:-all}"

  case "$TARGET" in
    icons)
      generate_icons
      ;;
    mac)
      install_deps
      generate_icons
      build_frontend
      build_mac
      ;;
    win)
      install_deps
      generate_icons
      build_frontend
      build_win
      ;;
    linux)
      install_deps
      generate_icons
      build_frontend
      build_linux
      ;;
    all)
      install_deps
      generate_icons
      build_frontend
      generate_ci
      generate_readme
      build_mac
      build_win
      build_linux
      print_summary
      ;;
    release)
      install_deps
      generate_icons
      build_frontend
      generate_ci
      generate_readme
      build_mac
      build_win
      build_linux
      create_release
      ;;
    ci)
      generate_ci
      generate_readme
      ok "Push to GitHub and tag to trigger CI builds on all platforms"
      ;;
    *)
      echo "Usage: ./build.sh [all|mac|win|linux|release|icons|ci]"
      exit 1
      ;;
  esac
}

main "$@"
