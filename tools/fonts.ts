/**
 * Renders a specimen of the three bitmap fonts to tools/out/fonts.png so the
 * glyphs can be inspected by eye. Run: npx tsx tools/fonts.ts
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { getFont, PRINTABLE_ASCII, rasteriseText } from '../src/engine/fontdata';
import type { FontName, Rgba } from '../src/engine/fontdata';
import { encodePng } from './png';

const W = 400;
const BG: Rgba = [24, 28, 48, 255];
const INK: Rgba = [255, 255, 255, 255];
const SHADOW: Rgba = [0, 0, 0, 255];
const LABEL: Rgba = [240, 200, 60, 255];

interface Row { font: FontName; text: string; ink?: Rgba }

const ROWS: Row[] = [
  { font: 'small', text: 'small 5x7, 6px advance:', ink: LABEL },
  { font: 'small', text: PRINTABLE_ASCII.slice(0, 48) },
  { font: 'small', text: PRINTABLE_ASCII.slice(48) },
  { font: 'small', text: '• × ° ← → ↑ ↓ ▲ ▼ ● ± ·  The quick brown fox jumps over the lazy dog' },
  { font: 'small', text: 'ENG 152/3 (12.4 ov)  CRR 6.20  Last: 4 W . 1 6 •' },
  { font: 'small', text: 'big 8x12 display face:', ink: LABEL },
  { font: 'big', text: 'ABCDEFGHIJKLM' },
  { font: 'big', text: 'NOPQRSTUVWXYZ' },
  { font: 'big', text: '0123456789 .,:!?-+/' },
  { font: 'big', text: "'\"%()•×°←→↑↓▲▼" },
  { font: 'big', text: 'SILLY POINT  SIX!  OUT?  4 RUNS' },
  { font: 'small', text: 'score (digits only):', ink: LABEL },
  { font: 'score', text: '0123456789  152-3  12.4  5:30  1/2' },
];

const rendered = ROWS.map((r) => {
  const font = getFont(r.font);
  return rasteriseText(font, r.text, r.ink ?? INK, r.ink ? undefined : SHADOW);
});
const H = rendered.reduce((a, r) => a + r.height + 6, 8);
const data = new Uint8ClampedArray(W * H * 4);
for (let i = 0; i < W * H; i++) data.set(BG, i * 4);
let y = 6;
for (const r of rendered) {
  for (let ry = 0; ry < r.height; ry++) {
    for (let rx = 0; rx < r.width && rx + 6 < W; rx++) {
      const si = (ry * r.width + rx) * 4;
      if (r.data[si + 3]! > 0) data.set(r.data.subarray(si, si + 4), ((y + ry) * W + rx + 6) * 4);
    }
  }
  y += r.height + 6;
}
mkdirSync('tools/out', { recursive: true });
writeFileSync('tools/out/fonts.png', encodePng({ width: W, height: H, data }, 3));
console.info(`wrote tools/out/fonts.png (${W}x${H} at 3x)`);
