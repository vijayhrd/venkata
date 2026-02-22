#!/usr/bin/env node

/**
 * Generate app icons for all platforms.
 * 
 * Prerequisites:
 *   npm install sharp png-to-ico
 * 
 * Usage:
 *   node scripts/generate-icons.js
 * 
 * This creates a simple PyEdit logo and generates:
 *   - assets/icon.icns (macOS)
 *   - assets/icon.ico  (Windows)
 *   - assets/icons/NxN.png (Linux, multiple sizes)
 * 
 * Alternatively, design your own 1024x1024 icon.png and run:
 *   node scripts/generate-icons.js --from icon.png
 */

const fs = require("fs");
const path = require("path");
const { execSync } = require("child_process");

const SIZES = [16, 32, 48, 64, 128, 256, 512, 1024];
const ASSETS = path.join(__dirname, "..", "assets");
const ICONS_DIR = path.join(ASSETS, "icons");

async function generateFromPng(inputPath) {
  let sharp, pngToIco;
  try {
    sharp = require("sharp");
  } catch {
    console.log("Installing sharp...");
    execSync("npm install sharp --no-save", { cwd: path.join(__dirname, "..") });
    sharp = require("sharp");
  }

  // Ensure directories
  fs.mkdirSync(ICONS_DIR, { recursive: true });

  const input = sharp(inputPath);

  // Generate PNGs for all sizes
  for (const size of SIZES) {
    const outPath = path.join(ICONS_DIR, `${size}x${size}.png`);
    await input.clone().resize(size, size).png().toFile(outPath);
    console.log(`  ✓ ${size}x${size}.png`);
  }

  // Copy 256x256 as main icon reference
  fs.copyFileSync(
    path.join(ICONS_DIR, "256x256.png"),
    path.join(ASSETS, "icon.png")
  );

  // Generate .ico (Windows) — contains 16, 32, 48, 256
  try {
    pngToIco = require("png-to-ico");
    const icoSizes = [16, 32, 48, 256];
    const icoPngs = icoSizes.map((s) =>
      fs.readFileSync(path.join(ICONS_DIR, `${s}x${s}.png`))
    );
    const ico = await pngToIco(icoPngs);
    fs.writeFileSync(path.join(ASSETS, "icon.ico"), ico);
    console.log("  ✓ icon.ico (Windows)");
  } catch {
    console.log("  ⚠ png-to-ico not found. Install with: npm install png-to-ico");
    console.log("    Then re-run this script to generate icon.ico");
  }

  // Generate .icns (macOS)
  if (process.platform === "darwin") {
    try {
      const iconsetDir = path.join(ASSETS, "icon.iconset");
      fs.mkdirSync(iconsetDir, { recursive: true });

      const icnsSizes = [
        [16, "16x16"],
        [32, "16x16@2x"],
        [32, "32x32"],
        [64, "32x32@2x"],
        [128, "128x128"],
        [256, "128x128@2x"],
        [256, "256x256"],
        [512, "256x256@2x"],
        [512, "512x512"],
        [1024, "512x512@2x"],
      ];

      for (const [size, name] of icnsSizes) {
        await input
          .clone()
          .resize(size, size)
          .png()
          .toFile(path.join(iconsetDir, `icon_${name}.png`));
      }

      execSync(`iconutil -c icns "${iconsetDir}" -o "${path.join(ASSETS, "icon.icns")}"`);
      fs.rmSync(iconsetDir, { recursive: true });
      console.log("  ✓ icon.icns (macOS)");
    } catch (err) {
      console.log(`  ⚠ Could not generate .icns: ${err.message}`);
    }
  } else {
    console.log("  ⚠ Skipping .icns (macOS only — run on Mac to generate)");
  }

  console.log("\n✅ Icons generated in assets/");
}

// Create a simple SVG-based icon if no input provided
async function generateDefaultIcon() {
  let sharp;
  try {
    sharp = require("sharp");
  } catch {
    console.log("Installing sharp...");
    execSync("npm install sharp --no-save", { cwd: path.join(__dirname, "..") });
    sharp = require("sharp");
  }

  const svg = `
<svg width="1024" height="1024" xmlns="http://www.w3.org/2000/svg">
  <defs>
    <linearGradient id="bg" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:#1a1b26"/>
      <stop offset="100%" style="stop-color:#24283b"/>
    </linearGradient>
  </defs>
  <rect width="1024" height="1024" rx="200" fill="url(#bg)"/>
  <text x="512" y="420" text-anchor="middle" font-family="SF Mono, Menlo, Consolas, monospace" font-size="340" font-weight="bold" fill="#7aa2f7">Py</text>
  <rect x="200" y="520" width="624" height="6" rx="3" fill="#3d59a1"/>
  <text x="512" y="730" text-anchor="middle" font-family="SF Pro Display, -apple-system, Segoe UI, sans-serif" font-size="140" font-weight="600" fill="#565f89">Edit</text>
  <circle cx="820" cy="250" r="45" fill="#9ece6a"/>
  <path d="M808 250 L815 260 L835 240" fill="none" stroke="#1a1b26" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

  const tmpPath = path.join(ASSETS, "_tmp_icon.png");
  await sharp(Buffer.from(svg)).resize(1024, 1024).png().toFile(tmpPath);
  await generateFromPng(tmpPath);
  fs.unlinkSync(tmpPath);
}

// ─── Main ────────────────────────────────────────────────────────────────────
async function main() {
  console.log("🎨 Generating PyEdit icons...\n");

  fs.mkdirSync(ASSETS, { recursive: true });
  fs.mkdirSync(ICONS_DIR, { recursive: true });

  const args = process.argv.slice(2);
  const fromIdx = args.indexOf("--from");

  if (fromIdx !== -1 && args[fromIdx + 1]) {
    const inputFile = path.resolve(args[fromIdx + 1]);
    if (!fs.existsSync(inputFile)) {
      console.error(`❌ File not found: ${inputFile}`);
      process.exit(1);
    }
    console.log(`Using: ${inputFile}\n`);
    await generateFromPng(inputFile);
  } else {
    console.log("No input file specified — generating default icon\n");
    await generateDefaultIcon();
  }
}

main().catch(console.error);
