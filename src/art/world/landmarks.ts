/**
 * The 12 invented landmarks, each drawn twice: as a piece of the delivery-view backdrop (anchored at
 * bottom centre, standing on the horizon) and as a small overhead version for the field view
 * (anchored at its centre). Because the registries are `Record<LandmarkId, ...>`, adding an id to
 * the core type breaks the typecheck until both versions exist.
 */
import type { LandmarkId, PixelImage } from '../../core/types';
import { Paint, hash2, rgb } from '../draw';
import type { Rgb } from '../draw';
import { mix } from '../palette';
import { overheadLandmarks } from './landmarkTop';

export const LANDMARK_IDS: readonly LandmarkId[] = [
  'clockTower', 'palmTrees', 'hills', 'oldPavilion', 'harbourCranes', 'mountains',
  'grassBank', 'bigScreen', 'treeLine', 'lighthouse', 'waterTower', 'floodlightPylons',
];

const OUT = rgb('#232a45');
const W = rgb('#f6f5ee');
const lite = (c: Rgb, t = 0.28): Rgb => mix(c, rgb('#fff4d0'), t);
const dark = (c: Rgb, t = 0.3): Rgb => mix(c, rgb('#2a2250'), t);

/** A lit box: highlight on the left edge, shade on the right, shade at the base. */
function box(p: Paint, x: number, y: number, w: number, h: number, base: Rgb): void {
  p.rect(x, y, w, h, base);
  p.rect(x, y, 1, h, lite(base));
  p.rect(x + w - 1, y, 1, h, dark(base));
  p.rect(x, y + h - 1, w, 1, dark(base, 0.2));
}

type Draw = () => PixelImage;

function clockTower(): PixelImage {
  const p = new Paint(30, 72, 15, 71);
  const stone = rgb('#c9a878'), roof = rgb('#3a8a78'), brass = rgb('#e8c050');
  box(p, 7, 28, 16, 44, stone);
  box(p, 4, 62, 22, 10, dark(stone, 0.15));
  box(p, 5, 14, 20, 18, stone);
  p.rect(4, 13, 22, 2, dark(stone, 0.22));
  for (let y = 36; y < 60; y += 8) { p.rect(13, y, 2, 5, dark(stone, 0.55)); p.rect(13, y, 1, 1, rgb('#f2c230')); }
  p.ellipse(15, 22, 7, 7, W); p.ellipse(15, 22, 5.6, 5.6, rgb('#f2efe0'));
  p.ellipse(15, 22, 7.5, 7.5, (x, y) => (Math.hypot(x + 0.5 - 15, y + 0.5 - 22) > 6.6 ? brass : W));
  p.line(15, 22, 15, 17, OUT); p.line(15, 22, 18, 24, OUT);
  p.set(15, 15, OUT); p.set(15, 29 - 0, OUT);
  p.poly([[3, 14], [27, 14], [15, -4 + 6]], roof);
  p.poly([[7, 12], [23, 12], [15, 2]], lite(roof, 0.2));
  p.rect(14, 0, 2, 4, brass);
  p.set(15, 0, brass);
  p.outline(OUT);
  return p.img;
}

function palmTrees(): PixelImage {
  const p = new Paint(72, 66, 36, 65);
  const g0 = rgb('#2f8a3a'), g1 = rgb('#52b04a'), g2 = rgb('#1f6a34'), trunk = rgb('#8a6038');
  const palm = (bx: number, h: number, bend: number): void => {
    const tx = (t: number): number => bx + bend * t * t;
    for (let i = 0; i <= h; i++) {
      const t = i / h, x = Math.round(tx(t)), y = 64 - i;
      p.rect(x - 1, y, 3, 1, i % 4 === 0 ? dark(trunk, 0.35) : trunk);
      p.set(x - 1, y, lite(trunk, 0.2));
    }
    const cx = Math.round(tx(1)), cy = 64 - h;
    const fronds: [number, number][] = [[-14, 2], [-11, -6], [-6, -10], [0, -11], [6, -9], [11, -5], [14, 3], [-8, 6], [8, 7]];
    for (const [dx, dy] of fronds) {
      const mx = cx + dx * 0.55, my = cy + Math.min(dy, 0) * 1.2 - 3;
      const ex = cx + dx, ey = cy + dy + 5;
      for (let s = 0; s <= 20; s++) {
        const t = s / 20;
        const x = (1 - t) * (1 - t) * cx + 2 * (1 - t) * t * mx + t * t * ex;
        const y = (1 - t) * (1 - t) * cy + 2 * (1 - t) * t * my + t * t * ey;
        p.set(x, y, dy < -4 ? g1 : g0); p.set(x, y + 1, g2);
        if (t > 0.25 && t < 0.95) { p.set(x, y - 1, dy < -4 ? g1 : g0); }
      }
    }
    p.ellipse(cx, cy + 1, 2, 2, rgb('#6a4a2a'));
  };
  palm(16, 46, -8); palm(40, 56, 7); palm(58, 36, 5);
  p.outline(OUT);
  return p.img;
}

function hills(): PixelImage {
  const w = 240, h = 38;
  const p = new Paint(w, h, w / 2, h - 1);
  const far = rgb('#6fa28a'), near = rgb('#4f9a4a'), nearHi = rgb('#78b85a'), tree = rgb('#2f7a3e');
  for (let x = 0; x < w; x++) {
    const hFar = 22 + 7 * Math.sin(x * 0.03) + 5 * Math.sin(x * 0.085 + 1);
    const hNear = 11 + 6 * Math.sin(x * 0.045 + 2) + 3 * Math.sin(x * 0.12);
    for (let y = 0; y < h; y++) {
      const up = h - 1 - y;
      if (up < hNear) { p.set(x, y, up > hNear - 3 && ((x + y) & 1) === 0 ? nearHi : near); if (up < 1) p.set(x, y, dark(near, 0.25)); }
      else if (up < hFar) { p.set(x, y, up > hFar - 2 ? lite(far, 0.3) : up < 4 ? dark(far, 0.1) : far); }
    }
    if (hash2(x, 3, 5) < 0.03 && hNear > 5) { p.rect(x, h - 1 - Math.floor(hNear) - 1, 2, 2, tree); }
  }
  return p.img;
}

function oldPavilion(): PixelImage {
  const p = new Paint(124, 56, 62, 55);
  const wall = rgb('#efe6c8'), roof = rgb('#8a3a30'), trim = rgb('#3a6a5a'), wood = rgb('#a88858');
  box(p, 6, 26, 112, 22, wall);
  p.rect(6, 41, 112, 7, dark(wall, 0.12));
  for (let x = 12; x < 112; x += 8) { p.rect(x, 43, 1, 5, wood); p.rect(x, 43, 4, 1, wood); }
  p.rect(6, 40, 112, 2, trim);
  p.poly([[2, 28], [122, 28], [112, 18], [12, 18]], roof);
  p.rect(12, 18, 100, 1, lite(roof, 0.35));
  for (let x = 14; x < 110; x += 10) p.rect(x, 30, 3, 6, dark(wall, 0.5));
  box(p, 44, 8, 36, 22, wall);
  p.poly([[40, 10], [84, 10], [62, -4 + 4]], roof);
  p.poly([[44, 9], [80, 9], [62, 1]], lite(roof, 0.18));
  p.rect(58, 14, 8, 10, dark(wall, 0.55)); p.rect(60, 14, 4, 4, rgb('#e8c050'));
  p.rect(61, -6 + 6, 2, 3, W);
  p.rect(62, 0, 1, 7, rgb('#d8d8e0'));
  p.poly([[63, 0], [70, 2], [63, 4]], rgb('#e8872c'));
  for (const x of [14, 96]) { p.rect(x, 22, 12, 4, trim); }
  p.outline(OUT);
  return p.img;
}

function harbourCranes(): PixelImage {
  const p = new Paint(120, 70, 60, 69);
  const cols = ['#c8323c', '#2f64c8', '#f2c230', '#2aa3a0', '#e8872c', '#7a46b0'].map(rgb);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 9; i++) {
    const n = Math.floor(hash2(i, r, 21) * cols.length);
    if (r === 2 && hash2(i, r, 3) < 0.5) continue;
    const x = 4 + i * 12 + (r === 1 ? 3 : 0);
    box(p, x, 61 - r * 6, 11, 6, cols[n]!);
    p.rect(x + 2, 62 - r * 6, 1, 4, dark(cols[n]!, 0.35)); p.rect(x + 5, 62 - r * 6, 1, 4, dark(cols[n]!, 0.35)); p.rect(x + 8, 62 - r * 6, 1, 4, dark(cols[n]!, 0.35));
  }
  const steel = rgb('#9aa6b8'), orange = rgb('#e8872c');
  const crane = (x: number, h: number): void => {
    p.rect(x, 69 - h, 2, h, orange); p.rect(x + 12, 69 - h, 2, h, orange);
    for (let y = 69 - h; y < 66; y += 7) { p.line(x + 2, y, x + 12, y + 7, steel); p.line(x + 12, y, x + 2, y + 7, steel); }
    p.rect(x - 4, 69 - h - 3, 40, 3, orange); p.rect(x - 4, 69 - h - 4, 40, 1, lite(orange));
    p.rect(x + 3, 69 - h - 8, 8, 5, steel);
    p.line(x + 28, 69 - h, x + 28, 69 - h + 14, rgb('#3b4050'));
    p.rect(x + 26, 69 - h + 14, 5, 3, rgb('#c8323c'));
    p.line(x + 12, 69 - h - 3, x + 36, 69 - h - 3, steel);
  };
  crane(6, 58); crane(56, 50);
  p.outline(OUT);
  return p.img;
}

function mountains(): PixelImage {
  const w = 260, h = 78;
  const p = new Paint(w, h, w / 2, h - 1);
  const rock = rgb('#7b86a8'), rockLit = rgb('#a4aecb'), rockDk = rgb('#566086'), snow = rgb('#f2f6ff'), snowDk = rgb('#b9c6e6');
  const peaks: [number, number, number][] = [[28, 40, 36], [74, 64, 44], [128, 54, 40], [176, 74, 48], [224, 46, 38], [250, 30, 30]];
  const ridge = (x: number): number => {
    let top = 0;
    for (const [cx, ph, hw] of peaks) top = Math.max(top, ph * Math.max(0, 1 - Math.abs(x - cx) / hw) + 3 * hash2(x >> 1, 1, 4));
    return top;
  };
  for (let x = 0; x < w; x++) {
    const top = Math.floor(ridge(x));
    for (let up = 0; up < top; up++) {
      const y = h - 1 - up;
      const pk = peaks.reduce((b, q) => (Math.abs(x - q[0]) < Math.abs(x - b[0]) ? q : b));
      const lit = x < pk[0];
      let c = lit ? rockLit : rockDk;
      if (up > pk[1] * 0.72 && up > top - 14 + 3 * hash2(x, up, 2)) c = lit ? snow : snowDk;
      else if (((x * 3 + up) % 11) === 0 && up > 6) c = lit ? rock : dark(rockDk, 0.2);
      if (up < 14) c = mix(c, rgb('#9fb8c8'), 0.4);
      p.set(x, y, c);
    }
  }
  return p.img;
}

function grassBank(): PixelImage {
  const p = new Paint(150, 22, 75, 21);
  const g = rgb('#4f9a4a'), gl = rgb('#78b85a'), gd = rgb('#357d33');
  for (let t = 0; t < 4; t++) {
    const y = 21 - t * 5, inset = t * 14;
    p.poly([[inset, y], [150 - inset, y], [150 - inset - 6, y - 5], [inset + 6, y - 5]], t & 1 ? g : gl);
    p.line(inset + 6, y - 5, 150 - inset - 6, y - 5, gd);
  }
  for (let i = 0; i < 26; i++) {
    const t = Math.floor(hash2(i, 1, 8) * 4), x = 20 + Math.floor(hash2(i, 2, 8) * 110);
    const y = 18 - t * 5;
    if (x < t * 14 + 8 || x > 142 - t * 14) continue;
    const cc = [rgb('#c8323c'), rgb('#f2c230'), rgb('#2f64c8'), W][i % 4]!;
    p.rect(x, y - 1, 2, 2, cc); p.set(x, y - 2, rgb('#e3a97c'));
  }
  p.outline(OUT);
  return p.img;
}

function bigScreen(): PixelImage {
  const p = new Paint(60, 60, 30, 59);
  const steel = rgb('#5d6676');
  p.rect(10, 38, 3, 21, steel); p.rect(47, 38, 3, 21, steel);
  p.line(12, 56, 28, 40, steel); p.line(48, 56, 32, 40, steel);
  box(p, 2, 2, 56, 38, rgb('#262238'));
  for (let y = 5; y < 37; y++) for (let x = 5; x < 55; x++) {
    const t = (y - 5) / 32;
    let c = mix(rgb('#1d3a8a'), rgb('#7a46b0'), t);
    if (y % 2 === 1) c = dark(c, 0.15);
    if (Math.hypot(x - 20, y - 24) < 7) c = mix(rgb('#f2c230'), rgb('#e8872c'), (y - 17) / 14);
    if (y > 30) c = (x + (y >> 1)) % 6 < 3 ? rgb('#2a6a3a') : rgb('#357d33');
    p.set(x, y, c);
  }
  p.rect(36, 10, 16, 2, W); p.rect(36, 14, 12, 1, rgb('#37d0ff')); p.rect(36, 17, 14, 1, rgb('#37d0ff'));
  p.rect(0, 4, 2, 8, steel); p.rect(58, 4, 2, 8, steel);
  p.outline(OUT);
  return p.img;
}

function treeLine(): PixelImage {
  const w = 200, h = 34;
  const p = new Paint(w, h, w / 2, h - 1);
  const cols = [rgb('#2f7a3e'), rgb('#3f8f3a'), rgb('#27683a')];
  let x = 2;
  let i = 0;
  while (x < w - 8) {
    const conifer = hash2(i, 4, 6) < 0.35;
    const rw = 7 + Math.floor(hash2(i, 5, 6) * 7), th = 16 + Math.floor(hash2(i, 6, 6) * 14);
    const c = cols[i % 3]!;
    if (conifer) {
      p.poly([[x, h - 1], [x + rw * 1.4, h - 1], [x + rw * 0.7, h - 1 - th - 4]], c);
      p.poly([[x + rw * 0.7, h - 1 - th - 4], [x + rw * 0.7, h - 1], [x, h - 1]], lite(c, 0.18));
      x += rw * 1.1;
    } else {
      p.rect(x + rw / 2 - 1, h - 6, 2, 6, rgb('#5a4028'));
      p.ellipse(x + rw / 2, h - 6 - th / 2, rw / 2 + 2, th / 2 + 1, (xx, yy) => {
        const d = hash2(xx, yy, 3) < 0.15;
        return xx < x + rw / 2 - 1 && yy < h - 8 - th / 2 ? (d ? c : lite(c, 0.22)) : d ? dark(c, 0.25) : c;
      });
      x += rw + 1;
    }
    i++;
  }
  return p.img;
}

function lighthouse(): PixelImage {
  const p = new Paint(40, 80, 20, 79);
  const rock = rgb('#7b7f92'), red = rgb('#c8323c');
  p.poly([[0, 79], [40, 79], [34, 70], [26, 66], [14, 66], [6, 70]], rock);
  p.poly([[0, 79], [14, 79], [10, 72], [6, 70]], lite(rock, 0.2));
  for (let y = 0; y < 44; y++) {
    const half = 6 - (y / 44) * 2;
    const band = Math.floor(y / 9) & 1;
    const c = band ? red : W;
    p.rect(Math.round(20 - half), 66 - y, Math.round(half * 2), 1, c);
    p.set(Math.round(20 - half), 66 - y, lite(c, 0.3)); p.set(Math.round(20 + half - 1), 66 - y, dark(c, 0.3));
  }
  p.rect(13, 20, 14, 2, rgb('#3b4050')); p.rect(13, 19, 14, 1, rgb('#8d97a6'));
  box(p, 16, 11, 8, 8, rgb('#f2d060'));
  p.rect(18, 13, 4, 4, rgb('#fff6c0'));
  p.poly([[14, 11], [26, 11], [20, 3]], rgb('#3b4050'));
  p.rect(19, 0, 2, 3, rgb('#3b4050'));
  p.outline(OUT);
  return p.img;
}

function waterTower(): PixelImage {
  const p = new Paint(40, 70, 20, 69);
  const steel = rgb('#8d97a6'), tank = rgb('#9fb0c8');
  p.line(6, 69, 11, 38, steel); p.line(34, 69, 29, 38, steel); p.line(14, 69, 15, 38, steel); p.line(26, 69, 25, 38, steel);
  for (let y = 62; y > 40; y -= 8) { p.line(8, y, 32, y - 8, dark(steel, 0.2)); p.line(32, y, 8, y - 8, dark(steel, 0.2)); }
  box(p, 5, 18, 30, 22, tank);
  for (let y = 21; y < 40; y += 6) p.rect(5, y, 30, 1, dark(tank, 0.25));
  for (let x = 9; x < 34; x += 5) p.set(x, 25, lite(tank));
  for (let y = 22; y < 40; y += 2) p.set(8 + (y % 4), y, rgb('#8a6038'));
  p.poly([[3, 18], [37, 18], [20, 6]], rgb('#c8323c'));
  p.poly([[3, 18], [20, 18], [20, 6]], lite(rgb('#c8323c'), 0.2));
  p.rect(19, 1, 2, 5, steel);
  p.line(36, 66, 36, 40, steel);
  p.outline(OUT);
  return p.img;
}

function floodlightPylons(): PixelImage {
  const p = new Paint(140, 76, 70, 75);
  const steel = rgb('#8d97a6'), lamp = rgb('#fff6c0');
  const pylon = (cx: number): void => {
    p.line(cx - 6, 75, cx - 2, 24, steel); p.line(cx + 6, 75, cx + 2, 24, steel);
    p.line(cx - 5, 75, cx - 1, 24, dark(steel, 0.2)); p.line(cx + 5, 75, cx + 1, 24, lite(steel, 0.2));
    for (let y = 70; y > 30; y -= 10) {
      const half = 6 - ((75 - y) / 51) * 4;
      p.line(cx - half, y, cx + half, y - 10, dark(steel, 0.15)); p.line(cx + half, y, cx - half, y - 10, dark(steel, 0.15));
      p.line(cx - half, y, cx + half, y, steel);
    }
    box(p, cx - 15, 2, 30, 22, rgb('#3b4050'));
    for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) { p.rect(cx - 13 + c * 6, 4 + r * 7, 4, 5, lamp); p.rect(cx - 13 + c * 6, 4 + r * 7, 4, 1, W); }
  };
  pylon(22); pylon(118);
  p.outline(OUT);
  return p.img;
}

const BACKDROP: Record<LandmarkId, Draw> = {
  clockTower, palmTrees, hills, oldPavilion, harbourCranes, mountains,
  grassBank, bigScreen, treeLine, lighthouse, waterTower, floodlightPylons,
};

const bCache = new Map<LandmarkId, PixelImage>();
/** The landmark as a delivery-view backdrop piece, anchored at its base centre. Cached; treat as read-only. */
export function landmarkBackdrop(id: LandmarkId): PixelImage {
  let im = bCache.get(id);
  if (!im) { im = BACKDROP[id](); bCache.set(id, im); }
  return im;
}

const oCache = new Map<LandmarkId, PixelImage>();
/** The small overhead version (about 30 px across at 2 px per metre), anchored at its centre. */
export function landmarkOverhead(id: LandmarkId): PixelImage {
  let im = oCache.get(id);
  if (!im) { im = overheadLandmarks[id](); oCache.set(id, im); }
  return im;
}
