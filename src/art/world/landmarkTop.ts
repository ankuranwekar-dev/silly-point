/** Overhead versions of the landmarks: lit from the upper left, shadows fall down and right. */
import type { LandmarkId, PixelImage } from '../../core/types';
import { Paint, hash2, rgb } from '../draw';
import type { Rgb } from '../draw';
import { mix } from '../palette';

const OUT = rgb('#232a45');
const W = rgb('#f6f5ee');
const SH = rgb('#1a2a1c');
const lite = (c: Rgb, t = 0.28): Rgb => mix(c, rgb('#fff4d0'), t);
const dark = (c: Rgb, t = 0.3): Rgb => mix(c, rgb('#2a2250'), t);
const S = 36, A = 18;
const pad = (): Paint => new Paint(S, S, A, A);
/** A shadow blob: the shape shifted down-right. */
const shadow = (p: Paint, cx: number, cy: number, rx: number, ry: number, dx = 4, dy = 4): void => p.ellipse(cx + dx, cy + dy, rx, ry, SH, 120);

function clockTower(): PixelImage {
  const p = pad();
  p.poly([[A + 3, A + 3], [A + 15, A + 9], [A + 9, A + 15], [A - 1, A + 5]], SH, 120);
  const r = rgb('#3a8a78');
  p.poly([[A - 6, A - 6], [A + 6, A - 6], [A, A]], lite(r, 0.3));
  p.poly([[A - 6, A - 6], [A - 6, A + 6], [A, A]], r);
  p.poly([[A + 6, A - 6], [A + 6, A + 6], [A, A]], dark(r, 0.3));
  p.poly([[A - 6, A + 6], [A + 6, A + 6], [A, A]], dark(r, 0.15));
  p.set(A, A, rgb('#e8c050'));
  p.outline(OUT);
  return p.img;
}

function palmTrees(): PixelImage {
  const p = pad();
  const g0 = rgb('#2f8a3a'), g1 = rgb('#52b04a');
  const palm = (cx: number, cy: number, n: number): void => {
    shadow(p, cx, cy, 5, 3, 3, 3);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.3, L = 7;
      for (let s = 2; s <= L; s++) {
        const x = cx + Math.cos(a) * s, y = cy + Math.sin(a) * s * 0.9 + (s > 4 ? 0.5 : 0);
        p.set(x, y, a > 3.2 && a < 5.8 ? g1 : g0);
        if (s < L - 1) p.set(x + 0.7, y + 0.7, g0);
      }
    }
    p.rect(cx - 1, cy - 1, 2, 2, rgb('#6a4a2a'));
  };
  palm(11, 13, 8); palm(25, 11, 7); palm(20, 25, 8);
  p.outline(OUT);
  return p.img;
}

function hills(): PixelImage {
  const p = pad();
  const g = rgb('#4f9a4a'), gl = rgb('#78b85a');
  const hill = (cx: number, cy: number, rx: number, ry: number): void => {
    p.ellipse(cx + 3, cy + 3, rx, ry, SH, 110);
    p.ellipse(cx, cy, rx, ry, (x, y) => (Math.hypot((x - cx) / rx, (y - cy) / ry) > 0.8 ? dark(g, 0.12) : g));
    p.ellipse(cx - 2, cy - 2, rx * 0.62, ry * 0.62, (x, y) => (((x + y) & 1) === 0 ? gl : g));
    p.ellipse(cx - 3, cy - 3, rx * 0.3, ry * 0.3, gl);
  };
  hill(22, 12, 12, 9); hill(11, 23, 10, 8); hill(26, 25, 9, 7);
  return p.img;
}

function oldPavilion(): PixelImage {
  const p = pad();
  const roof = rgb('#8a3a30');
  p.rect(7, 14, 24, 14, SH, 120);
  p.rect(3, 9, 30, 15, rgb('#efe6c8'));
  p.rect(3, 9, 30, 8, lite(roof, 0.05)); p.rect(3, 17, 30, 7, dark(roof, 0.2));
  p.rect(3, 17, 30, 1, lite(roof, 0.4));
  p.rect(13, 5, 10, 19, lite(roof, 0.05)); p.rect(13, 14, 10, 10, dark(roof, 0.2)); p.rect(13, 13, 10, 1, lite(roof, 0.4));
  p.rect(3, 24, 30, 3, rgb('#a88858'));
  for (let x = 4; x < 32; x += 3) p.set(x, 26, rgb('#efe6c8'));
  p.rect(17, 2, 2, 5, W);
  p.outline(OUT);
  return p.img;
}

function harbourCranes(): PixelImage {
  const p = pad();
  const sea = rgb('#2f64c8');
  p.rect(0, 0, S, S, sea);
  for (let i = 0; i < 40; i++) p.set(hash2(i, 1, 3) * S, hash2(i, 2, 3) * S, lite(sea, 0.3));
  p.rect(0, 20, S, 16, rgb('#8d97a6'));
  p.rect(0, 20, S, 1, rgb('#bec6d0'));
  const cols = ['#c8323c', '#f2c230', '#2aa3a0', '#e8872c', '#2f64c8'].map(rgb);
  for (let i = 0; i < 6; i++) for (let r = 0; r < 2; r++) { p.rect(1 + i * 6, 24 + r * 5, 5, 4, cols[(i + r * 2) % cols.length]!); p.rect(1 + i * 6, 24 + r * 5, 5, 1, lite(cols[(i + r * 2) % cols.length]!)); }
  const or = rgb('#e8872c');
  p.rect(5, 6, 1, 20, or); p.rect(26, 6, 1, 20, or);
  p.rect(2, 12, 28, 2, or); p.rect(2, 12, 28, 1, lite(or));
  p.rect(7, 10, 4, 4, rgb('#9aa6b8'));
  p.rect(5, 14, 2, 2, SH, 110); p.rect(26, 14, 2, 2, SH, 110);
  p.outline(OUT);
  return p.img;
}

function mountains(): PixelImage {
  const p = pad();
  const lit = rgb('#a4aecb'), dk = rgb('#566086'), snow = rgb('#f2f6ff');
  const peak = (cx: number, cy: number, r: number): void => {
    const n = 6;
    for (let i = 0; i < n; i++) {
      const a0 = (i / n) * Math.PI * 2 + 0.4, a1 = ((i + 1) / n) * Math.PI * 2 + 0.4;
      const wob = 0.8 + 0.4 * hash2(i, Math.round(cx), 5);
      const c = Math.cos((a0 + a1) / 2 + 2.4) > 0 ? dk : lit;
      p.poly([[cx, cy], [cx + Math.cos(a0) * r * wob, cy + Math.sin(a0) * r * wob], [cx + Math.cos(a1) * r * wob, cy + Math.sin(a1) * r * wob]], c);
      p.poly([[cx, cy], [cx + Math.cos(a0) * r * 0.38, cy + Math.sin(a0) * r * 0.38], [cx + Math.cos(a1) * r * 0.38, cy + Math.sin(a1) * r * 0.38]], Math.cos((a0 + a1) / 2 + 2.4) > 0 ? rgb('#b9c6e6') : snow);
    }
  };
  p.ellipse(22, 23, 14, 10, SH, 100);
  peak(11, 20, 10); peak(25, 14, 11); peak(20, 24, 9);
  return p.img;
}

function grassBank(): PixelImage {
  const p = pad();
  const g = rgb('#4f9a4a'), gl = rgb('#78b85a'), gd = rgb('#357d33');
  for (let t = 0; t < 4; t++) {
    const r = 17 - t * 4;
    p.ellipse(A, A + 5, r, r * 0.8, t & 1 ? g : gl);
  }
  for (let t = 0; t < 4; t++) {
    const r = 17 - t * 4;
    for (let a = 0; a < 90; a++) { const an = a / 90 * Math.PI * 2; p.set(A + Math.cos(an) * r, A + 5 + Math.sin(an) * r * 0.8, gd); }
  }
  for (let i = 0; i < 14; i++) p.set(8 + hash2(i, 1, 9) * 20, 8 + hash2(i, 2, 9) * 16, [rgb('#c8323c'), rgb('#f2c230'), W][i % 3]!);
  return p.img;
}

function bigScreen(): PixelImage {
  const p = pad();
  p.rect(8, 16, 24, 6, SH, 120);
  p.rect(5, 12, 26, 4, rgb('#262238'));
  p.rect(6, 12, 24, 2, rgb('#37d0ff'));
  p.rect(6, 12, 24, 1, rgb('#d8f6ff'));
  p.rect(6, 14, 24, 1, rgb('#1d3a8a'));
  p.rect(5, 16, 3, 3, rgb('#5d6676')); p.rect(28, 16, 3, 3, rgb('#5d6676'));
  p.rect(3, 9, 30, 1, mix(rgb('#37d0ff'), rgb('#101a38'), 0.7), 120);
  p.outline(OUT);
  return p.img;
}

function treeLine(): PixelImage {
  const p = pad();
  const cols = [rgb('#2f7a3e'), rgb('#3f8f3a'), rgb('#27683a')];
  for (let i = 0; i < 5; i++) {
    const cx = 5 + i * 6.5, cy = 15 + (i & 1) * 5, r = 4.5 + hash2(i, 3, 3) * 1.8;
    p.ellipse(cx + 2.5, cy + 2.5, r, r, SH, 120);
  }
  for (let i = 0; i < 5; i++) {
    const cx = 5 + i * 6.5, cy = 15 + (i & 1) * 5, r = 4.5 + hash2(i, 3, 3) * 1.8;
    const c = cols[i % 3]!;
    p.ellipse(cx, cy, r, r, (x, y) => (x + y < cx + cy - 1 ? lite(c, 0.25) : hash2(x, y, 4) < 0.2 ? dark(c, 0.25) : c));
  }
  p.outline(OUT);
  return p.img;
}

function lighthouse(): PixelImage {
  const p = pad();
  p.ellipse(A, A, 16, 16, rgb('#2f64c8'));
  for (let i = 0; i < 20; i++) p.set(4 + hash2(i, 1, 5) * 28, 4 + hash2(i, 2, 5) * 28, rgb('#5a8ae0'));
  p.ellipse(A, A, 10, 9, rgb('#7b7f92'));
  p.ellipse(A - 2, A - 2, 6, 5, rgb('#9a9eb0'));
  p.poly([[A + 3, A + 3], [A + 15, A + 7], [A + 15, A + 10], [A + 5, A + 5]], SH, 110);
  p.poly([[A, A], [A - 16, A - 5], [A - 16, A - 11]], rgb('#fff6c0'), 70);
  p.ellipse(A, A, 5, 5, W);
  p.ellipse(A, A, 5, 5, (x, y) => (Math.hypot(x + 0.5 - A, y + 0.5 - A) > 3.5 ? rgb('#c8323c') : W));
  p.ellipse(A, A, 2.2, 2.2, rgb('#f2d060'));
  p.set(A - 1, A - 1, rgb('#fff6c0'));
  p.outline(OUT);
  return p.img;
}

function waterTower(): PixelImage {
  const p = pad();
  const tank = rgb('#9fb0c8'), roof = rgb('#c8323c');
  p.ellipse(A + 6, A + 6, 9, 9, SH, 120);
  for (const [x, y] of [[-8, -8], [8, -8], [-8, 8], [8, 8]] as [number, number][]) p.rect(A + x - 1, A + y - 1, 3, 3, rgb('#5d6676'));
  p.line(A - 8, A - 8, A + 8, A + 8, rgb('#8d97a6')); p.line(A + 8, A - 8, A - 8, A + 8, rgb('#8d97a6'));
  p.ellipse(A, A, 8, 8, tank);
  const n = 8;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2, a1 = ((i + 1) / n) * Math.PI * 2;
    const c = Math.cos((a0 + a1) / 2 - 0.8) > 0 ? lite(roof, 0.2) : dark(roof, 0.25);
    p.poly([[A, A], [A + Math.cos(a0) * 8, A + Math.sin(a0) * 8], [A + Math.cos(a1) * 8, A + Math.sin(a1) * 8]], c);
  }
  p.set(A, A, rgb('#8d97a6'));
  p.outline(OUT);
  return p.img;
}

function floodlightPylons(): PixelImage {
  const p = pad();
  const steel = rgb('#8d97a6'), lamp = rgb('#fff6c0');
  const pylon = (cx: number, cy: number): void => {
    p.poly([[cx, cy], [cx + 13, cy + 4], [cx + 13, cy + 6], [cx, cy + 2]], SH, 110);
    p.rect(cx - 3, cy - 3, 7, 7, rgb('#3b4050'));
    p.rect(cx - 2, cy - 2, 5, 5, steel);
    p.line(cx - 2, cy - 2, cx + 2, cy + 2, dark(steel, 0.3)); p.line(cx + 2, cy - 2, cx - 2, cy + 2, dark(steel, 0.3));
    p.rect(cx - 6, cy - 7, 13, 3, rgb('#3b4050'));
    for (let i = 0; i < 4; i++) p.rect(cx - 5 + i * 3, cy - 6, 2, 1, lamp);
  };
  pylon(9, 20); pylon(26, 14);
  p.outline(OUT);
  return p.img;
}

export const overheadLandmarks: Record<LandmarkId, () => PixelImage> = {
  clockTower, palmTrees, hills, oldPavilion, harbourCranes, mountains,
  grassBank, bigScreen, treeLine, lighthouse, waterTower, floodlightPylons,
};
