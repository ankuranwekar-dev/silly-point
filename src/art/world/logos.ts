/**
 * The title logo, the channel logo and the trophy. All original: the lettering is a 6x8 bitmap
 * alphabet drawn here, the channel mark and trophy are signed-distance shapes sampled per pixel.
 */
import type { PixelImage } from '../../core/types';
import { characterFrame } from '../character';
import type { CharacterLook } from '../look';
import { Paint, rgb } from '../draw';
import type { Rgb } from '../draw';
import { mix } from '../palette';

// ─────────────────────────── title logo ───────────────────────────

const GLYPH_W = 6, GLYPH_H = 8;
const GLYPHS: Record<string, string[]> = {
  S: ['.####.', '##..##', '##....', '.####.', '..####', '....##', '##..##', '.####.'],
  I: ['######', '.####.', '..##..', '..##..', '..##..', '..##..', '.####.', '######'],
  L: ['##....', '##....', '##....', '##....', '##....', '##....', '######', '######'],
  Y: ['##..##', '##..##', '.####.', '..##..', '..##..', '..##..', '..##..', '..##..'],
  P: ['#####.', '##..##', '##..##', '#####.', '##....', '##....', '##....', '##....'],
  O: ['.####.', '##..##', '##..##', '##..##', '##..##', '##..##', '##..##', '.####.'],
  N: ['##..##', '###.##', '###.##', '######', '##.###', '##.###', '##..##', '##..##'],
  T: ['######', '######', '..##..', '..##..', '..##..', '..##..', '..##..', '..##..'],
};

const INK = rgb('#14121f');
const FACE = ['#fff6b0', '#ffd028', '#ff9a1a', '#e8501e'].map(rgb);
const EXTRUDE = rgb('#6a1840'), EXTRUDE2 = rgb('#3d1038');

function textRow(p: Paint, word: string, x0: number, y0: number, s: number, shear: number): void {
  const depth = Math.max(2, Math.round(s * 0.7));
  const cells: [number, number][] = [];
  [...word].forEach((ch, li) => {
    GLYPHS[ch]!.forEach((row, ry) => [...row].forEach((c, rx) => { if (c === '#') cells.push([li * (GLYPH_W + 1) + rx, ry]); }));
  });
  const mask = new Set<number>();
  const H = GLYPH_H * s;
  const key = (x: number, y: number): number => (y + 64) * 4096 + (x + 64);
  for (const [cx, cy] of cells) for (let yy = 0; yy < s; yy++) for (let xx = 0; xx < s; xx++) {
    const y = cy * s + yy;
    const x = cx * s + xx + Math.floor((H - y) * shear);
    mask.add(key(x, y));
  }
  const has = (x: number, y: number): boolean => mask.has(key(x, y));
  const put = (x: number, y: number, c: Rgb): void => p.set(x0 + x, y0 + y, c);
  // extrusion, farthest first so nearer layers overwrite
  for (let k = depth; k >= 1; k--) for (const m of mask) put((m % 4096) - 64 + k, Math.floor(m / 4096) - 64 + k, k > depth / 2 ? EXTRUDE2 : EXTRUDE);
  // face with horizontal colour bands per letter
  for (const m of mask) {
    const x = (m % 4096) - 64, y = Math.floor(m / 4096) - 64;
    const t = y / H;
    let c = FACE[t < 0.16 ? 0 : t < 0.5 ? 1 : t < 0.76 ? 2 : 3]!;
    if (!has(x, y - 1)) c = rgb('#ffffff');
    else if (!has(x - 1, y)) c = mix(c, rgb('#ffffff'), 0.35);
    else if (!has(x + 1, y) || !has(x, y + 1)) c = mix(c, EXTRUDE, 0.35);
    put(x, y, c);
  }
}

/** The title logo: a stacked "SILLY / POINT" in chunky italics beside a crouched fielder and a batter. Height is about 0.44 x width. */
export function sillyPointLogo(width: number): PixelImage {
  const W = Math.max(96, Math.round(width));
  const H = Math.round(W * 0.44);
  const p = new Paint(W, H, Math.floor(W / 2), H - 1);
  const s = Math.max(1, Math.floor((W * 0.6) / 38));
  const shear = 0.16;
  const ow = Math.max(1, Math.round(s / 3));
  const word = 34 * s + Math.ceil(GLYPH_H * s * shear);
  const tx = Math.round(W * 0.02) + ow + 1;
  const textH = GLYPH_H * s * 2 + Math.round(s * 1.5);
  const ty = Math.round((H - textH) / 2) - Math.round(s * 0.5);
  const layer = new Paint(W, H);
  textRow(layer, 'SILLY', tx, ty, s, shear);
  textRow(layer, 'POINT', tx + Math.round(s * 1.5), ty + GLYPH_H * s + Math.round(s * 1.5), s, shear);
  for (let i = 0; i < ow; i++) layer.outline(INK);
  // drop shadow under the whole lettering
  const sh = new Paint(W, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (layer.alpha(x, y)) sh.set(x + ow, y + ow + 1, rgb('#080c1c'), 150);
  p.blit(sh.img, 0, 0);
  p.blit(layer.img, 0, 0);

  // a seam-stitched swoosh under the lettering
  const sw = Math.round(word * 0.92);
  const sy = ty + textH + Math.round(s * 1.2);
  for (let x = 0; x < sw; x++) {
    const t = x / sw, yy = sy + Math.round(Math.sin(t * Math.PI) * -s * 0.8);
    p.rect(tx + x, yy, 1, Math.max(1, Math.round(s * 0.6)), rgb('#c8323c'));
    p.set(tx + x, yy, rgb('#ff7a5a'));
    if (x % Math.max(3, s) === 0) p.rect(tx + x, yy - 1, 1, Math.max(1, Math.round(s * 0.6)) + 2, rgb('#f6f5ee'));
  }

  // the picture on the right: a batter, and a fielder crouched right under his nose
  const figH = Math.round(H * 0.7);
  const app = { skin: 2 as const, hair: 'short' as const, hairColour: 'black' as const, facialHair: 'none' as const, build: 'average' as const, height: 'average' as const, battingHeadwear: 'helmet' as const, fieldingHeadwear: 'none' as const };
  const whites = { shirt: '#f6f5ee' as const, shirtAlt: '#c8323c' as const, trousers: '#f6f5ee' as const, trim: '#1d2f6b' as const, cap: '#1d2f6b' as const, helmet: '#1d2f6b' as const, text: '#1d2f6b' as const, pattern: 'plain' as const };
  const navy = { shirt: '#1d2f6b' as const, shirtAlt: '#f2c230' as const, trousers: '#1d2f6b' as const, trim: '#f2c230' as const, cap: '#f2c230' as const, helmet: '#f2c230' as const, text: '#ffffff' as const, pattern: 'shoulderBands' as const };
  const batLook: CharacterLook = { appearance: app, kit: whites, uniform: 'kit', headwear: 'helmet', pads: true, gloves: 'batting' };
  const fldLook: CharacterLook = { appearance: { ...app, skin: 4 }, kit: navy, uniform: 'kit', headwear: 'helmet', pads: false, gloves: 'none' };
  const bat = characterFrame({ role: 'batter', anim: 'stance', frame: 0, heightPx: figH, look: batLook });
  const fld = characterFrame({ role: 'fielder', anim: 'catchLow', frame: 4, heightPx: Math.round(figH * 0.82), look: fldLook });
  const groundY = H - 4;
  const bx = Math.round(W * 0.86), fx = Math.round(W * 0.7);
  p.ellipse(Math.round((bx + fx) / 2), groundY + 1, Math.round(W * 0.2), 3, rgb('#080c1c'), 140);
  p.blit(bat, bx - bat.anchorX, groundY - bat.anchorY);
  p.blit(fld, fx - fld.anchorX, groundY - fld.anchorY);
  // the ball, on its way in
  const bxp = Math.round(W * 0.78), byp = Math.round(H * 0.18), br = Math.max(2, Math.round(W / 60));
  for (let i = 1; i <= 5; i++) p.rect(bxp + i * br * 2 - br * 2 + br, byp - Math.round(i * 0.3 * br), Math.max(1, br - 1), Math.max(1, br - 1), rgb('#f6f5ee'), 200 - i * 30);
  p.ellipse(bxp, byp, br, br, rgb('#c8323c'));
  p.line(bxp - br + 1, byp - 1, bxp + br - 1, byp + 1, rgb('#f6f5ee'));
  p.set(bxp - 1, byp - br + 1, rgb('#ff7a5a'));
  return p.img;
}

// ─────────────────────────── channel logo ───────────────────────────

export const CHANNEL = { primary: '#0b1d4f', secondary: '#ff8a00', accent: '#37d0ff', text: '#ffffff' } as const;

const rotate = (x: number, y: number, a: number): [number, number] => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)];

/** Distance (negative inside) to a ring of the given mid radius and thickness. */
const ringD = (x: number, y: number, rm: number, t: number): number => Math.abs(Math.hypot(x, y) - rm) - t / 2;

/** ORBIT 8: an orange ringed planet whose tilted ring doubles as a ball seam, and a chunky italic 8. */
export function channelLogo(size: number): PixelImage {
  const N = Math.max(8, Math.round(size));
  const p = new Paint(N, N, Math.floor(N / 2), Math.floor(N / 2));
  const prim = rgb(CHANNEL.primary), orange = rgb(CHANNEL.secondary), cyan = rgb(CHANNEL.accent), white = rgb(CHANNEL.text);
  const deep = rgb('#06113a');
  const tilt = -0.5;
  const pcx = 0.40, pcy = 0.45, pr = 0.265;
  const px8 = 0.72, py8 = 0.675;
  const ow = Math.max(0.035, 1.1 / N);
  const L = [-0.55, -0.6, 0.58];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = (i + 0.5) / N, v = (j + 0.5) / N;
    // rounded square badge
    const qx = Math.abs(u - 0.5) - 0.5 + 0.17, qy = Math.abs(v - 0.5) - 0.5 + 0.17;
    const dBadge = Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - 0.17;
    if (dBadge > 0) continue;
    let c = mix(prim, rgb('#173a8a'), Math.max(0, 0.5 - Math.hypot(u - 0.3, v - 0.25)) * 0.9);
    if (dBadge > -Math.max(0.035, 1 / N)) c = cyan;
    else if (dBadge > -Math.max(0.07, 2 / N)) c = mix(c, deep, 0.5);
    // ring geometry in the ring's own tilted frame
    const [rx, ry] = rotate(u - pcx, v - pcy, -tilt);
    const ringE = Math.hypot(rx / 0.47, ry / 0.15);
    const inRing = Math.abs(ringE - 1) < 0.2;
    const ringFront = ry > 0;
    const drawRing = (): void => {
      const phi = Math.atan2(ry / 0.15, rx / 0.47);
      const stitch = ((phi / (Math.PI * 2) * 26) % 1 + 1) % 1 < 0.4;
      c = Math.abs(ringE - 1) < 0.07 && stitch && N >= 24 ? white : Math.abs(ringE - 1) < 0.11 ? cyan : mix(cyan, deep, 0.4);
    };
    if (inRing && !ringFront) drawRing();
    // planet
    const dx = u - pcx, dy = v - pcy, d = Math.hypot(dx, dy);
    if (d < pr) {
      const nx = dx / pr, ny = dy / pr, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
      const lit = nx * L[0]! + ny * L[1]! + nz * L[2]!;
      const [, by] = rotate(dx, dy, -tilt);
      const band = Math.floor((by + 1) * 7.5) & 1;
      let pc = band ? orange : mix(orange, rgb('#ffb040'), 0.45);
      if (lit > 0.82) pc = rgb('#ffe0a0'); else if (lit < 0.05) pc = mix(orange, rgb('#8a3a00'), 0.7); else if (lit < 0.32) pc = mix(pc, rgb('#a84a00'), 0.5);
      c = pc;
    }
    if (inRing && ringFront) drawRing();
    // the italic 8
    const sx = (u - px8) + (v - py8) * 0.2, sy = v - py8;
    const d8 = Math.min(ringD(sx, sy + 0.115, 0.085, 0.085), ringD(sx, sy - 0.115, 0.108, 0.1));
    if (d8 < ow) c = d8 < 0 ? white : deep;
    p.set(i, j, c);
  }
  return p.img;
}

// ─────────────────────────── trophy ───────────────────────────

/**
 * The trophy: a tall two-handled silver cup with a fluted bowl, gold rim, scroll handles and a
 * domed lid topped by a small gold star, on an octagonal navy plinth with a blank gold plate.
 * `size` is the height in px; the width is 0.8 x that.
 */
export function trophy(size: number): PixelImage {
  const H = Math.max(24, Math.round(size));
  const Wd = Math.round(H * 0.8);
  const p = new Paint(Wd, H, Math.floor(Wd / 2), H - 1);
  const silver = ['#ffffff', '#e4e9ee', '#bec6d0', '#8d97a6', '#5d6676'].map(rgb);
  const gold = ['#fffbd0', '#ffe060', '#f2c230', '#c98d1a', '#8a5a10'].map(rgb);
  const navy = ['#3a56b0', '#2a3f8f', '#1d2f6b', '#14214f'].map(rgb);
  const toneS = (lit: number): Rgb => silver[lit > 0.85 ? 0 : lit > 0.5 ? 1 : lit > 0.15 ? 2 : lit > -0.25 ? 3 : 4]!;
  const toneG = (lit: number): Rgb => gold[lit > 0.85 ? 0 : lit > 0.55 ? 1 : lit > 0.2 ? 2 : lit > -0.2 ? 3 : 4]!;
  const ar = Wd / H;
  /** Half width of the bowl at height v (an inverted bell). */
  const bowlW = (v: number): number => (v < 0.255 || v > 0.555 ? 0 : v < 0.36 ? 0.17 + 0.05 * Math.sin(((v - 0.255) / 0.105) * (Math.PI / 2)) : 0.22 - 0.17 * Math.pow((v - 0.36) / 0.195, 1.6));
  for (let j = 0; j < H; j++) for (let i = 0; i < Wd; i++) {
    const u = (i + 0.5) / Wd, v = (j + 0.5) / H;
    const x = (u - 0.5) * ar;
    const ax = Math.abs(x);
    let c: Rgb | null = null;
    // ── octagonal plinth: a flat top face, then three visible facets ──
    if (v >= 0.78 && v < 0.805 && ax < 0.31 - (v - 0.78) * 2) c = navy[0]!;
    if (v >= 0.805 && v < 1.0 && ax < 0.31) {
      const facet = ax < 0.13 ? 0 : 1;
      c = facet === 0 ? navy[1]! : x < 0 ? navy[0]! : navy[3]!;
      if (ax > 0.125 && ax < 0.14) c = navy[3]!;
      if (v < 0.815) c = gold[2]!;                              // gold top trim
      else if (v > 0.985) c = gold[3]!;                         // gold foot trim
      else if (facet === 0 && v > 0.86 && v < 0.94 && ax < 0.085) c = v < 0.868 || x < -0.077 ? gold[0]! : v > 0.932 || x > 0.077 ? gold[4]! : gold[2]!; // the blank plate
    }
    // ── foot and stem ──
    if (v >= 0.725 && v < 0.78 && ax < 0.19 - (v - 0.725) * -0.5) c = v < 0.74 ? gold[2]! : toneS(-x * 3 + 0.3);
    if (v >= 0.56 && v < 0.725 && ax < 0.03 + 0.0 + (v > 0.69 ? (v - 0.69) * 1.4 : 0)) c = toneS(-x / 0.03 * 0.6 + 0.3);
    const kv = (v - 0.63) / 0.03, kx = x / 0.075;
    if (kv * kv + kx * kx < 1) c = toneG(-kx * 0.6 - kv * 0.4 + 0.3);
    // ── scroll handles: a ring on each side, open towards the bowl, with a curl at the top ──
    for (const sgn of [-1, 1]) {
      const hx = x * sgn - 0.255, hv = v - 0.39;
      const d = Math.hypot(hx / 0.1, hv / 0.15);
      if (Math.abs(d - 1) < 0.2 && !(hx < -0.05 && Math.abs(hv) < 0.06)) c = toneG(-(x * sgn - 0.255) * 5 - hv * 3 + (sgn < 0 ? 0.3 : 0));
      const cx = x * sgn - 0.2, cv = v - 0.268;
      if (cx * cx + cv * cv < 0.0007) c = toneG(0.6);
      const kx2 = x * sgn - 0.345, kv2 = v - 0.39;
      if (kx2 * kx2 + kv2 * kv2 < 0.0005) c = toneG(0.8);
    }
    // ── fluted bowl ──
    const w = bowlW(v);
    if (w > 0 && ax < w) {
      const sx = x / w;
      const flute = Math.floor((sx + 1) * 3.5) & 1;
      const lit = -sx * 0.75 + 0.35 + (flute ? -0.18 : 0.12) + (v < 0.4 ? 0.05 : 0);
      c = toneS(lit);
      if (v < 0.285) c = toneG(-sx * 0.7 + 0.35);               // gold rim band
      else if (v > 0.285 && v < 0.295) c = toneG(-sx * 0.6 - 0.1);
    }
    // ── domed lid and star ──
    const dv = (v - 0.255) / 0.15, dx = x / 0.18;
    if (dv < 0 && dv > -1 && dx * dx + dv * dv < 1) {
      const nz = Math.sqrt(1 - dx * dx - dv * dv);
      c = toneS(-dx * 0.5 - dv * 0.6 + nz * 0.62);
      if (v > 0.228 && v < 0.256) c = toneG(-dx * 0.6 + 0.3);
    }
    const sx2 = x, sv = v - 0.075;
    const r = Math.hypot(sx2, sv), th = Math.atan2(sv, sx2);
    if (r < 0.032 + 0.034 * Math.max(0, Math.cos(5 * (th + Math.PI / 2)))) c = toneG(-sx2 * 6 + 0.45);
    if (v >= 0.1 && v < 0.145 && ax < 0.012) c = toneG(-x * 40 + 0.2);        // the little neck under the star
    if (c) p.set(i, j, c);
  }
  p.outline(rgb('#232a45'));
  return p.img;
}
