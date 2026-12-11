/** Small props: stumps, balls, shadows, sightscreens, boards and crowd tiles. */
import type { Hex, PixelImage } from '../core/types';
import { KIND_CAP, rasterise } from './raster';
import type { Part } from './raster';
import { PALETTE, hexToRgb, mix, ramp, rampOf } from './palette';
import type { Ramp, Rgb } from './palette';

export type PropId = 'stumps' | 'ball' | 'ballShadow' | 'sightscreen' | 'adBoard' | 'crowd';

export interface PropOptions {
  /** stumps: height of the stumps in px (default 24). */
  heightPx?: number;
  /** ballShadow / sightscreen / adBoard / crowd: width in px. */
  widthPx?: number;
  /** ball: diameter 1..5 px. */
  sizePx?: number;
  ball?: 'red' | 'white';
  /** stumps: standing, hit (toppling, bails flying) or cartwheeling. */
  state?: 'standing' | 'hit' | 'cartwheel';
  /** Animation frame: stumps hit 0..5, cartwheel 0..7; crowd 0..1. */
  frame?: number;
  /** sightscreen colour. */
  colour?: 'white' | 'black';
  /** crowd: shirt colours and number of rows. */
  colours?: readonly Hex[];
  rows?: number;
  /** crowd: makes each tile different but repeatable. */
  seed?: number;
}

export const STUMP_FRAMES = { standing: 1, hit: 6, cartwheel: 8 } as const;

const OUT = hexToRgb(PALETTE.ink);

function img(w: number, h: number, ax: number, ay: number): PixelImage {
  return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4), anchorX: ax, anchorY: ay };
}
function put(im: PixelImage, x: number, y: number, c: Rgb, a = 255): void {
  x = Math.round(x); y = Math.round(y);
  if (x < 0 || y < 0 || x >= im.width || y >= im.height) return;
  const i = (y * im.width + x) * 4;
  im.data[i] = c[0]; im.data[i + 1] = c[1]; im.data[i + 2] = c[2]; im.data[i + 3] = a;
}
function rect(im: PixelImage, x: number, y: number, w: number, h: number, c: Rgb): void {
  for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) put(im, x + xx, y + yy, c);
}

function cap(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, mat: number, grp: number): Part {
  return { kind: KIND_CAP, a: x0, b: y0, c: r0, d: x1, e: y1, f: r1, mat, grp, z: (grp + 1) * 100, flat: false, tag: 0, thin: true };
}
function stumps(o: PropOptions): PixelImage {
  const H = Math.max(6, Math.round(o.heightPx ?? 24));
  const state = o.state ?? 'standing';
  const frame = Math.max(0, Math.round(o.frame ?? 0));
  const r = Math.max(0.9, H / 20);
  const gap = Math.max(1.2, H / 14);
  const sp = 2 * r + gap;
  const W = Math.ceil(sp * 2 + H * 1.8) + 8, Ht = Math.ceil(H * 2.2) + 8;
  const ox = Math.floor(W / 2), oy = Math.floor(Ht * 0.66);
  const ramps: Ramp[] = [rampOf(PALETTE.stumpWood), rampOf(PALETTE.willow)];
  const parts: Part[] = [];
  const stump = (i: number, bx: number, by: number, ang: number, lift: number): void => {
    // rig coordinates: y up; ang from vertical in radians
    const x0 = bx, y0 = by + lift;
    parts.push(cap(x0, y0, r, x0 + Math.sin(ang) * H, y0 + Math.cos(ang) * H, r * 0.95, 0, i));
  };
  const bail = (i: number, x: number, y: number, ang: number): void => {
    const L = sp * 0.5;
    parts.push(cap(x - Math.cos(ang) * L, y - Math.sin(ang) * L, 0.7, x + Math.cos(ang) * L, y + Math.sin(ang) * L, 0.7, 1, i));
  };
  const GRP = [0, 1, 2, 3, 4];
  if (state === 'standing') {
    for (let i = 0; i < 3; i++) stump(GRP[i]!, (i - 1) * sp, 0, 0, 0);
    bail(3, -sp / 2, H + 0.6, 0); bail(4, sp / 2, H + 0.6, 0);
  } else if (state === 'hit') {
    const f = Math.min(frame, 5) / 5;
    // off stump falls left, leg stump right, middle stump back (shortened by foreshortening)
    stump(0, -sp, 0, -f * 1.1, 0);
    stump(2, sp, 0, f * 0.9, 0);
    parts.push(cap(0, 0, r, Math.sin(0.15 * f) * H, Math.cos(f * 0.9) * H, r * 0.95, 0, 1));
    // bails fly up and out
    const bx = (s: number) => s * f * H * 0.55;
    const by = (s: number) => H + 0.6 + (f * 1.6 - f * f * 1.9) * H * 0.6 * (s > 0 ? 1.1 : 0.9);
    bail(3, -sp / 2 + bx(-1), by(-1), -f * 5); bail(4, sp / 2 + bx(1), by(1), f * 4);
  } else {
    // middle stump pulled out and tumbling; others lean back
    const f = (frame % 8) / 7;
    stump(0, -sp, 0, -0.35, 0);
    stump(2, sp, 0, 0.35, 0);
    const ang = f * Math.PI * 3.2;
    const cx = 0.3 * f * H, cy = H * (0.5 + 1.1 * (4 * f * (1 - f)));
    parts.push(cap(cx - Math.sin(ang) * H / 2, cy - Math.cos(ang) * H / 2, r, cx + Math.sin(ang) * H / 2, cy + Math.cos(ang) * H / 2, r, 0, 1));
    bail(3, -sp / 2 - f * H * 0.4, H + (f * 1.4 - f * f * 1.6) * H * 0.7, -f * 7);
    bail(4, sp / 2 + f * H * 0.5, H + (f * 1.1 - f * f * 1.4) * H * 0.7, f * 6);
  }
  return rasterise({
    parts: parts.sort((a, b) => a.z - b.z), stamps: [], groups: [0, 1, 2, 3, 4].map((i) => ({ z: i + 1, line: true })),
    ramps, shirtMat: 0, shirtAltMat: 0, alt: null, frame: { hx: 0, hy: 0, ax: 0, ay: 1, rx: 1, ry: 0 }, outline: OUT,
  }, { w: W, h: Ht, ox, oy, scale: 1, sizePx: H });
}

function ball(o: PropOptions): PixelImage {
  const s = Math.min(5, Math.max(1, Math.round(o.sizePx ?? 3)));
  const white = o.ball === 'white';
  const base = hexToRgb(white ? PALETTE.ballWhite : PALETTE.ballRed);
  const [hi, , lo] = ramp(base);
  const seam = hexToRgb(white ? PALETTE.ballRed : PALETTE.ballWhite);
  if (s <= 2) {
    const im = img(s, s, (s - 1) >> 1, (s - 1) >> 1);
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) put(im, x, y, s === 2 && x + y === 2 ? lo : s === 2 && x + y === 0 ? hi : base);
    return im;
  }
  const w = s + 2, c = (w - 1) / 2;
  const im = img(w, w, Math.floor(c), Math.floor(c));
  const rad = s / 2;
  for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
    const d = Math.hypot(x - c, y - c);
    if (d <= rad + 0.1) {
      const lit = (x - c) + (y - c) < -rad * 0.55, dark = (x - c) + (y - c) > rad * 0.5;
      put(im, x, y, lit ? hi : dark ? lo : base);
    } else if (d <= rad + 1.05) put(im, x, y, OUT);
  }
  if (s >= 4) for (let y = 1; y < w - 1; y += 1) put(im, Math.round(c + 0.5 * (y % 2 ? 0 : 1) - 0.5), y, seam);
  else put(im, Math.floor(c), Math.floor(c), seam);
  return im;
}

function ballShadow(o: PropOptions): PixelImage {
  const W = Math.max(3, Math.round(o.widthPx ?? 8));
  const H = Math.max(2, Math.round(W * 0.42));
  const im = img(W, H, (W - 1) >> 1, (H - 1) >> 1);
  const c = hexToRgb(PALETTE.shadow);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const d = Math.hypot((x - (W - 1) / 2) / (W / 2), (y - (H - 1) / 2) / (H / 2));
    if (d <= 1) put(im, x, y, c, d < 0.55 ? 120 : 70);
  }
  return im;
}

function sightscreen(o: PropOptions): PixelImage {
  const W = Math.max(16, Math.round(o.widthPx ?? 48));
  const H = Math.max(10, Math.round(W * 0.42));
  const black = o.colour === 'black';
  const [hi, base, lo] = ramp(hexToRgb(black ? PALETTE.night : PALETTE.white));
  const im = img(W, H, W >> 1, H - 1);
  const legH = Math.max(2, Math.round(H * 0.14));
  rect(im, 0, 0, W, H - legH, OUT);
  rect(im, 1, 1, W - 2, H - legH - 2, base);
  rect(im, 1, 1, W - 2, 1, hi);
  rect(im, 1, H - legH - 2, W - 2, 1, lo);
  // frame ribs
  const ribs = Math.max(2, Math.floor(W / 14));
  for (let i = 1; i <= ribs; i++) rect(im, Math.round((i * W) / (ribs + 1)), 2, 1, H - legH - 4, lo);
  for (const x of [Math.round(W * 0.12), Math.round(W * 0.82)]) { rect(im, x, H - legH, 2, legH, OUT); rect(im, x, H - legH, 1, legH, mix(base, hexToRgb(PALETTE.ink), 0.45)); }
  return im;
}

function adBoard(o: PropOptions): PixelImage {
  const W = Math.max(16, Math.round(o.widthPx ?? 64));
  const H = Math.max(6, Math.round(o.heightPx ?? 12));
  const im = img(W, H + 2, W >> 1, H + 1);
  const face = hexToRgb(PALETTE.uiBar), edge = hexToRgb(PALETTE.silver), edgeLo = hexToRgb(PALETTE.steel);
  rect(im, 0, 0, W, H, OUT);
  rect(im, 1, 1, W - 2, H - 2, edge);
  rect(im, 1, H - 2, W - 2, 1, edgeLo);
  rect(im, 2, 2, W - 4, H - 4, face);
  rect(im, 2, 2, W - 4, 1, mix(face, hexToRgb(PALETTE.white), 0.18));
  rect(im, 2, H - 3, W - 4, 1, mix(face, hexToRgb(PALETTE.ink), 0.3));
  rect(im, 1, H, 2, 2, OUT); rect(im, W - 3, H, 2, 2, OUT);
  return im;
}

function crowd(o: PropOptions): PixelImage {
  const W = Math.max(8, Math.round(o.widthPx ?? 64));
  const rows = Math.max(1, Math.round(o.rows ?? 3));
  const rowH = 7;
  const H = rows * rowH + 2;
  const im = img(W, H, W >> 1, H - 1);
  const cols = (o.colours && o.colours.length ? o.colours : [PALETTE.red, PALETTE.blue, PALETTE.yellow, PALETTE.white]).map((c) => hexToRgb(c));
  const skins = [PALETTE.skin0, PALETTE.skin1, PALETTE.skin2, PALETTE.skin3, PALETTE.skin4].map((c) => hexToRgb(c));
  const hairs = [PALETTE.hairBlack, PALETTE.hairDarkBrown, PALETTE.hairBrown, PALETTE.hairBlond].map((c) => hexToRgb(c));
  const frame = (o.frame ?? 0) & 1;
  let s = ((o.seed ?? 1) * 2654435761) >>> 0;
  const rnd = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; };
  const back = hexToRgb(PALETTE.night);
  rect(im, 0, 0, W, H, back);
  for (let r = 0; r < rows; r++) {
    const y0 = r * rowH;
    const shade = 1 - (rows - 1 - r) * 0.06;
    for (let x = 1 + (r % 2) * 2; x < W - 2; x += 4) {
      if (rnd() < 0.08) continue;
      const shirt = cols[Math.floor(rnd() * cols.length)]!;
      const skin = skins[Math.floor(rnd() * skins.length)]!, hair = hairs[Math.floor(rnd() * hairs.length)]!;
      const waves = rnd() < 0.3, side = rnd() < 0.5 ? -1 : 1, phase = rnd() < 0.5 ? 0 : 1;
      const up = waves && (frame ^ phase) === 1;
      const k = (c: Rgb) => mix(c, back, 1 - shade) as Rgb;
      rect(im, x, y0 + 4, 3, 3, k(shirt));
      rect(im, x, y0 + 4, 1, 3, k(mix(shirt, hexToRgb(PALETTE.ink), 0.2)));
      rect(im, x, y0 + 1, 3, 3, k(skin));
      rect(im, x, y0 + 1, 3, 1, k(hair));
      if (waves) {
        if (up) { put(im, x + (side > 0 ? 3 : -1), y0 + 3, k(skin)); put(im, x + (side > 0 ? 3 : -1), y0 + 2, k(skin)); put(im, x + (side > 0 ? 3 : -1), y0 + 1, k(skin)); }
        else put(im, x + (side > 0 ? 3 : -1), y0 + 5, k(skin));
      }
    }
  }
  return im;
}

const propCache = new Map<string, PixelImage>();

/** Props are cached by id and options; treat the returned image as read-only. */
export function prop(id: PropId, opts: PropOptions = {}): PixelImage {
  const key = id + JSON.stringify(opts);
  let v = propCache.get(key);
  if (!v) { v = makeProp(id, opts); if (propCache.size > 400) propCache.clear(); propCache.set(key, v); }
  return v;
}

function makeProp(id: PropId, opts: PropOptions): PixelImage {
  switch (id) {
    case 'stumps': return stumps(opts);
    case 'ball': return ball(opts);
    case 'ballShadow': return ballShadow(opts);
    case 'sightscreen': return sightscreen(opts);
    case 'adBoard': return adBoard(opts);
    case 'crowd': return crowd(opts);
  }
}
