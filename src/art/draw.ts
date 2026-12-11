/**
 * Hand-drawing helpers for the code-drawn art that is not a rigged character: ground, landmarks,
 * backdrops, logos. Everything works on a PixelImage and runs in Node. All "randomness" is a hash of
 * the position and a seed, so a given request always draws the same picture.
 */
import type { PixelImage } from '../core/types';
import { hexToRgb, mix } from './palette';
import type { Rgb } from './palette';

export type { Rgb };
export const rgb = (hex: string): Rgb => hexToRgb(hex);

/** Deterministic hash of two ints and a seed to [0, 1). */
export function hash2(x: number, y: number, seed = 0): number {
  let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) + Math.imul(seed | 0, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

export function hashString(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}

const BAYER4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
/** Ordered-dither threshold for a pixel, in (0, 1). */
export const bayer = (x: number, y: number): number => (BAYER4[((y & 3) << 2) | (x & 3)]! + 0.5) / 16;

export function newImage(w: number, h: number, ax = 0, ay = 0): PixelImage {
  return { width: w, height: h, data: new Uint8ClampedArray(w * h * 4), anchorX: ax, anchorY: ay };
}

/** A pencil over a PixelImage. */
export class Paint {
  readonly img: PixelImage;
  constructor(w: number, h: number, ax = 0, ay = 0) { this.img = newImage(w, h, ax, ay); }
  get w(): number { return this.img.width; }
  get h(): number { return this.img.height; }

  set(x: number, y: number, c: Rgb, a = 255): void {
    x = Math.floor(x); y = Math.floor(y);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = (y * this.w + x) * 4, d = this.img.data;
    if (a >= 255 || d[i + 3] === 0) {
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a;
    } else {
      const t = a / 255;
      d[i] = d[i]! + (c[0] - d[i]!) * t; d[i + 1] = d[i + 1]! + (c[1] - d[i + 1]!) * t; d[i + 2] = d[i + 2]! + (c[2] - d[i + 2]!) * t;
      d[i + 3] = Math.max(d[i + 3]!, a);
    }
  }
  get(x: number, y: number): [number, number, number, number] {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return [0, 0, 0, 0];
    const i = (y * this.w + x) * 4, d = this.img.data;
    return [d[i]!, d[i + 1]!, d[i + 2]!, d[i + 3]!];
  }
  alpha(x: number, y: number): number { return this.get(x, y)[3]; }
  rect(x: number, y: number, w: number, h: number, c: Rgb, a = 255): void {
    for (let yy = 0; yy < h; yy++) for (let xx = 0; xx < w; xx++) this.set(x + xx, y + yy, c, a);
  }
  fill(c: Rgb): void { this.rect(0, 0, this.w, this.h, c); }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: Rgb | ((x: number, y: number) => Rgb), a = 255): void {
    const x0 = Math.floor(cx - rx), x1 = Math.ceil(cx + rx), y0 = Math.floor(cy - ry), y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      const dx = (x + 0.5 - cx) / rx, dy = (y + 0.5 - cy) / ry;
      if (dx * dx + dy * dy <= 1) this.set(x, y, typeof c === 'function' ? c(x, y) : c, a);
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Rgb, a = 255): void {
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.set(x0, y0, c, a);
      if (x0 === x1 && y0 === y1) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x0 += sx; }
      if (e2 <= dx) { err += dx; y0 += sy; }
    }
  }
  /** Filled convex or concave polygon (even-odd) sampled at pixel centres. */
  poly(pts: readonly (readonly [number, number])[], c: Rgb | ((x: number, y: number) => Rgb), a = 255): void {
    let ymin = Infinity, ymax = -Infinity;
    for (const p of pts) { ymin = Math.min(ymin, p[1]); ymax = Math.max(ymax, p[1]); }
    for (let y = Math.floor(ymin); y <= Math.ceil(ymax); y++) {
      const yc = y + 0.5, xs: number[] = [];
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i]!, q = pts[(i + 1) % pts.length]!;
        if ((p[1] <= yc && q[1] > yc) || (q[1] <= yc && p[1] > yc)) xs.push(p[0] + ((yc - p[1]) / (q[1] - p[1])) * (q[0] - p[0]));
      }
      xs.sort((u, v) => u - v);
      for (let i = 0; i + 1 < xs.length; i += 2) {
        for (let x = Math.round(xs[i]! - 0.5); x < Math.round(xs[i + 1]! - 0.5); x++) this.set(x, y, typeof c === 'function' ? c(x, y) : c, a);
      }
    }
  }
  blit(src: PixelImage, x: number, y: number, flipX = false): void {
    for (let yy = 0; yy < src.height; yy++) for (let xx = 0; xx < src.width; xx++) {
      const sx = flipX ? src.width - 1 - xx : xx;
      const si = (yy * src.width + sx) * 4;
      const a = src.data[si + 3]!;
      if (a) this.set(x + xx, y + yy, [src.data[si]!, src.data[si + 1]!, src.data[si + 2]!], a);
    }
  }
  /** 1 px outline (4-neighbour) around everything opaque, drawn only on empty pixels. */
  outline(c: Rgb): void {
    const add: number[] = [];
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      if (this.alpha(x, y)) continue;
      if (this.alpha(x - 1, y) || this.alpha(x + 1, y) || this.alpha(x, y - 1) || this.alpha(x, y + 1)) add.push(y * this.w + x);
    }
    for (const i of add) this.set(i % this.w, Math.floor(i / this.w), c);
  }
  image(): PixelImage { return this.img; }
}

export function flipImage(im: PixelImage): PixelImage {
  const p = new Paint(im.width, im.height, im.width - 1 - im.anchorX, im.anchorY);
  p.blit(im, 0, 0, true);
  return p.img;
}

/** Whole-number nearest-neighbour enlargement. */
export function scaleImage(im: PixelImage, k: number): PixelImage {
  if (k === 1) return im;
  const p = new Paint(im.width * k, im.height * k, im.anchorX * k, im.anchorY * k);
  for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) {
    const si = (Math.floor(y / k) * im.width + Math.floor(x / k)) * 4;
    const i = (y * p.w + x) * 4;
    p.img.data[i] = im.data[si]!; p.img.data[i + 1] = im.data[si + 1]!; p.img.data[i + 2] = im.data[si + 2]!; p.img.data[i + 3] = im.data[si + 3]!;
  }
  return p.img;
}

/** Linear colour stops sampled with an ordered dither, so a gradient uses only the stop colours. */
export function ditherStops(stops: readonly Rgb[], t: number, x: number, y: number): Rgb {
  if (stops.length === 1) return stops[0]!;
  const f = Math.min(Math.max(t, 0), 1) * (stops.length - 1);
  const i = Math.min(Math.floor(f), stops.length - 2);
  return bayer(x, y) < f - i ? stops[i + 1]! : stops[i]!;
}

/** Shift a colour towards another (used for light, haze and night). */
export const tintRgb = (c: Rgb, to: Rgb, t: number): Rgb => mix(c, to, t);

/** Multiply-style relight of a whole image in place. */
export function tintImage(im: PixelImage, to: Rgb, t: number, keepBright = 1): void {
  for (let i = 0; i < im.data.length; i += 4) {
    if (!im.data[i + 3]) continue;
    const lum = (0.3 * im.data[i]! + 0.59 * im.data[i + 1]! + 0.11 * im.data[i + 2]!) / 255;
    const k = lum > 0.93 && keepBright < 1 ? t * keepBright : t;
    im.data[i] += (to[0] - im.data[i]!) * k; im.data[i + 1] += (to[1] - im.data[i + 1]!) * k; im.data[i + 2] += (to[2] - im.data[i + 2]!) * k;
  }
}
