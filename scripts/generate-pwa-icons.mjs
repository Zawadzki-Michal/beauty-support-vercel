// One-off generator for the PWA app icons (public/icons/*). Pure vector
// shapes only (no <text>) so output doesn't depend on which fonts happen to
// be installed on the machine running this script. Re-run after a brand
// color change: `node scripts/generate-pwa-icons.mjs`.

import sharp from "sharp";
import { mkdirSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

const outDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "public", "icons");
mkdirSync(outDir, { recursive: true });

const GOLD = "#c4a567";
const CREAM = "#fbf8f1";

// A simple 4-petal bloom mark, centered in a 512x512 canvas.
function bloomSvg({ size, background, cornerRadius, petalColor, padding = 0 }) {
  const cx = size / 2;
  const cy = size / 2;
  const scale = (size - padding * 2) / 512;
  const petalRx = 70 * scale;
  const petalRy = 130 * scale;
  const offset = 95 * scale;
  const petals = [0, 90, 180, 270]
    .map(
      (deg) =>
        `<ellipse cx="${cx}" cy="${cy - offset}" rx="${petalRx}" ry="${petalRy}" fill="${petalColor}" transform="rotate(${deg} ${cx} ${cy})" opacity="0.92"/>`
    )
    .join("");
  const centerR = 26 * scale;

  return `<svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}" xmlns="http://www.w3.org/2000/svg">
    ${background ? `<rect width="${size}" height="${size}" rx="${cornerRadius ?? 0}" fill="${background}"/>` : ""}
    ${petals}
    <circle cx="${cx}" cy="${cy}" r="${centerR}" fill="${background ?? "#ffffff"}"/>
  </svg>`;
}

async function render(svg, size, filename) {
  const buffer = await sharp(Buffer.from(svg)).resize(size, size).png().toBuffer();
  writeFileSync(path.join(outDir, filename), buffer);
  console.log("wrote", filename);
}

async function main() {
  await render(bloomSvg({ size: 192, background: GOLD, cornerRadius: 40, petalColor: CREAM }), 192, "icon-192.png");
  await render(bloomSvg({ size: 512, background: GOLD, cornerRadius: 108, petalColor: CREAM }), 512, "icon-512.png");
  // Maskable icons need extra padding (the "safe zone") since OS shells crop
  // to a circle/rounded-square around the full bleed image.
  await render(
    bloomSvg({ size: 512, background: GOLD, cornerRadius: 0, petalColor: CREAM, padding: 64 }),
    512,
    "icon-maskable-512.png"
  );
  await render(bloomSvg({ size: 180, background: GOLD, cornerRadius: 0, petalColor: CREAM }), 180, "apple-touch-icon.png");
}

main();
