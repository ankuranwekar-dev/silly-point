/**
 * The rasteriser. Takes rig-space parts (capsules and ellipses), samples them at
 * pixel centres, then shades from the WHOLE visible region of each limb group:
 * the shade comes from the distance to that region's silhouette and a fixed
 * light, never from each shape's own edge, so overlapping shapes of one limb
 * merge into a single form instead of a pile of sausages. Finally a 1 px outline
 * goes around the union silhouette.
 */
import type { PixelImage } from '../core/types';
import { PALETTE, hexToRgb, mix } from './palette';
import type { Ramp, Rgb } from './palette';
import { TUNING } from './tuning';

export const KIND_CAP = 0;
export const KIND_ELLIPSE = 1;

export interface Part {
  kind: 0 | 1;
  /** cap: x0,y0,r0,x1,y1,r1.  ellipse: cx,cy,rx,ry,rot(rad),unused. */
  a: number; b: number; c: number; d: number; e: number; f: number;
  mat: number;
  grp: number;
  z: number;
  /** Detail parts keep their base tone (no rim shading). */
  flat: boolean;
  /** 1 = takes the shirt pattern. */
  tag: number;
  /** Do not shrink below minLimbPx. */
  thin: boolean;
}

export interface Stamp {
  /** Rig-space centre. */
  x: number; y: number;
  /** Size in whole pixels (at least 1). */
  w: number; h: number;
  rgb: Rgb;
  /** Only draw over this material id (-1 = anywhere on the body). */
  need: number;
  /** Pixel offset applied after projecting (to nudge by exact pixels). */
  dx?: number; dy?: number;
}

export interface GroupInfo { z: number; line: boolean }

export interface RasterSpec {
  w: number; h: number;
  /** Pixel position of the rig origin (ground point between the feet). */
  ox: number; oy: number;
  /** Pixels per rig unit. */
  scale: number;
  /** The figure's standing height in px, which picks rim widths. */
  sizePx: number;
}

export interface BodyFrame { hx: number; hy: number; ax: number; ay: number; rx: number; ry: number }

export interface RasterInput {
  parts: Part[];
  stamps: Stamp[];
  groups: GroupInfo[];
  ramps: Ramp[];
  /** Material id to use where the shirt pattern says "alternate". */
  shirtMat: number;
  shirtAltMat: number;
  alt: ((u: number, v: number) => boolean) | null;
  frame: BodyFrame;
  outline: Rgb;
  /** Skip the outline (used by tests that check it separately). */
  noOutline?: boolean;
}

const INF = 1e9;

export function rasterise(inp: RasterInput, sp: RasterSpec): PixelImage {
  const { w, h, ox, oy, scale } = sp;
  const n = w * h;
  const parts = inp.parts;
  const top = new Int16Array(n).fill(-1);

  // 1. coverage: later (higher z) parts overwrite earlier ones
  for (let i = 0; i < parts.length; i++) {
    const p = parts[i]!;
    if (p.kind === KIND_CAP) {
      const minR = p.thin ? TUNING.minLimbPx : 0.5;
      const x0 = ox + p.a * scale, y0 = oy - p.b * scale;
      const x1 = ox + p.d * scale, y1 = oy - p.e * scale;
      const r0 = Math.max(p.c * scale, minR), r1 = Math.max(p.f * scale, minR);
      const rMax = Math.max(r0, r1);
      const bx0 = Math.max(0, Math.floor(Math.min(x0, x1) - rMax)), bx1 = Math.min(w - 1, Math.ceil(Math.max(x0, x1) + rMax));
      const by0 = Math.max(0, Math.floor(Math.min(y0, y1) - rMax)), by1 = Math.min(h - 1, Math.ceil(Math.max(y0, y1) + rMax));
      const dx = x1 - x0, dy = y1 - y0;
      const len2 = dx * dx + dy * dy;
      for (let py = by0; py <= by1; py++) {
        const qy = py + 0.5;
        for (let px = bx0; px <= bx1; px++) {
          const qx = px + 0.5;
          let t = len2 > 1e-9 ? ((qx - x0) * dx + (qy - y0) * dy) / len2 : 0;
          t = t < 0 ? 0 : t > 1 ? 1 : t;
          const r = r0 + (r1 - r0) * t;
          const ex = qx - (x0 + dx * t), ey = qy - (y0 + dy * t);
          if (ex * ex + ey * ey <= r * r) top[py * w + px] = i;
        }
      }
    } else {
      const cx = ox + p.a * scale, cy = oy - p.b * scale;
      const minR = p.thin ? TUNING.minLimbPx : 0.5;
      const rx = Math.max(p.c * scale, minR), ry = Math.max(p.d * scale, minR);
      const rot = p.e;
      // rig rotation is counter-clockwise (y up); pixel space flips y, so rotate by +rot in pixel space
      const cs = Math.cos(rot), sn = Math.sin(rot);
      const rm = Math.max(rx, ry);
      const bx0 = Math.max(0, Math.floor(cx - rm)), bx1 = Math.min(w - 1, Math.ceil(cx + rm));
      const by0 = Math.max(0, Math.floor(cy - rm)), by1 = Math.min(h - 1, Math.ceil(cy + rm));
      for (let py = by0; py <= by1; py++) {
        for (let px = bx0; px <= bx1; px++) {
          const qx = px + 0.5 - cx, qy = py + 0.5 - cy;
          const lx = qx * cs - qy * sn, ly = qx * sn + qy * cs;
          if ((lx * lx) / (rx * rx) + (ly * ly) / (ry * ry) <= 1) top[py * w + px] = i;
        }
      }
    }
  }

  // 2. material and group maps (with shirt pattern in body space)
  const mat = new Int16Array(n).fill(-1);
  const grp = new Int16Array(n).fill(-1);
  const fr = inp.frame;
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const i = py * w + px;
      const ti = top[i]!;
      if (ti < 0) continue;
      const p = parts[ti]!;
      let m = p.mat;
      if (p.tag === 1 && inp.alt) {
        const rxu = (px + 0.5 - ox) / scale - fr.hx, ryu = (oy - (py + 0.5)) / scale - fr.hy;
        const u = rxu * fr.rx + ryu * fr.ry;
        const v = rxu * fr.ax + ryu * fr.ay;
        if (inp.alt(u, v)) m = inp.shirtAltMat;
      }
      mat[i] = m;
      grp[i] = p.grp;
    }
  }

  // 3. distance to the region's silhouette, per group
  const gz = inp.groups;
  const dist = new Float32Array(n).fill(INF);
  const isBoundaryNeighbour = (g: number, q: number): boolean => {
    const gq = grp[q]!;
    if (gq < 0) return true;
    if (gq === g) return false;
    return gz[gq]!.z <= gz[g]!.z;
  };
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const i = py * w + px;
      const g = grp[i]!;
      if (g < 0) continue;
      if (px === 0 || px === w - 1 || py === 0 || py === h - 1 ||
        isBoundaryNeighbour(g, i - 1) || isBoundaryNeighbour(g, i + 1) ||
        isBoundaryNeighbour(g, i - w) || isBoundaryNeighbour(g, i + w)) dist[i] = 1;
    }
  }
  const D1 = 1, D2 = 1.4142;
  const relax = (i: number, q: number, c: number) => {
    if (grp[q] === grp[i]) { const v = dist[q]! + c; if (v < dist[i]!) dist[i] = v; }
  };
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const i = py * w + px;
      if (grp[i]! < 0) continue;
      if (px > 0) relax(i, i - 1, D1);
      if (py > 0) {
        relax(i, i - w, D1);
        if (px > 0) relax(i, i - w - 1, D2);
        if (px < w - 1) relax(i, i - w + 1, D2);
      }
    }
  }
  for (let py = h - 1; py >= 0; py--) {
    for (let px = w - 1; px >= 0; px--) {
      const i = py * w + px;
      if (grp[i]! < 0) continue;
      if (px < w - 1) relax(i, i + 1, D1);
      if (py < h - 1) {
        relax(i, i + w, D1);
        if (px < w - 1) relax(i, i + w + 1, D2);
        if (px > 0) relax(i, i + w - 1, D2);
      }
    }
  }

  // 4. shade from the silhouette distance field
  const data = new Uint8ClampedArray(n * 4);
  const T = TUNING.shade;
  const hiW = sp.sizePx < 70 ? T.hiWidthBelow70px : T.hiWidthAbove;
  const loW = sp.sizePx < 40 ? T.loWidthBelow40px : T.loWidthAbove;
  const dAt = (g: number, own: number, q: number): number => {
    // value of the field at neighbour q as seen from pixel i of group g
    if (q < 0 || q >= n) return 0;
    const gq = grp[q]!;
    if (gq < 0) return 0;
    if (gq === g) { const v = dist[q]!; return v >= INF ? own : v; }
    return gz[gq]!.z > gz[g]!.z ? own : 0;
  };
  const toneOf = new Uint8Array(n).fill(1);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const i = py * w + px;
      const g = grp[i]!;
      if (g < 0) continue;
      const own = dist[i]!;
      if (own >= INF) continue;
      const ti = top[i]!;
      if (parts[ti]!.flat) continue;
      const l = px > 0 ? i - 1 : -1, r = px < w - 1 ? i + 1 : -1;
      const u = py > 0 ? i - w : -1, dn = py < h - 1 ? i + w : -1;
      const gx = (dAt(g, own, r) - dAt(g, own, l)) * 0.5;
      const gy = (dAt(g, own, dn) - dAt(g, own, u)) * 0.5;
      const mag = Math.sqrt(gx * gx + gy * gy);
      if (mag < T.minGradient) continue;
      // inward direction vs. light coming from up-left: boundary on the lit side => inward points down-right
      const s = (gx + gy) * 0.7071 / mag;
      if (s > T.litCos && own <= hiW) toneOf[i] = 0;
      else if (s < T.shadeCos && own <= loW) toneOf[i] = 2;
    }
  }
  for (let i = 0; i < n; i++) {
    const m = mat[i]!;
    if (m < 0) continue;
    const c = inp.ramps[m]![toneOf[i]!]!;
    data[i * 4] = c[0]; data[i * 4 + 1] = c[1]; data[i * 4 + 2] = c[2]; data[i * 4 + 3] = 255;
  }

  // 5. single-pixel details (eyes, buttons, pad straps...)
  for (const s of inp.stamps) {
    const px0 = Math.floor(ox + s.x * scale) + (s.dx ?? 0);
    const py0 = Math.floor(oy - s.y * scale) + (s.dy ?? 0);
    for (let yy = 0; yy < s.h; yy++) {
      for (let xx = 0; xx < s.w; xx++) {
        const px = px0 + xx, py = py0 + yy;
        if (px < 0 || py < 0 || px >= w || py >= h) continue;
        const i = py * w + px;
        if (mat[i]! < 0) continue;
        if (s.need >= 0 && mat[i] !== s.need) continue;
        data[i * 4] = s.rgb[0]; data[i * 4 + 1] = s.rgb[1]; data[i * 4 + 2] = s.rgb[2];
      }
    }
  }

  // 6. inner separating lines: the pixel BEHIND a front limb darkens
  const ink = hexToRgb(PALETTE.ink);
  const lineMix = T.innerLine;
  const darkened = new Uint8Array(n);
  for (let py = 0; py < h; py++) {
    for (let px = 0; px < w; px++) {
      const i = py * w + px;
      const g = grp[i]!;
      if (g < 0) continue;
      const nb = [px > 0 ? i - 1 : -1, px < w - 1 ? i + 1 : -1, py > 0 ? i - w : -1, py < h - 1 ? i + w : -1];
      for (const q of nb) {
        if (q < 0) continue;
        const gq = grp[q]!;
        if (gq < 0 || gq === g) continue;
        if (gz[gq]!.z > gz[g]!.z && gz[gq]!.line) { darkened[i] = 1; break; }
      }
    }
  }
  for (let i = 0; i < n; i++) {
    if (!darkened[i]) continue;
    const c = mix([data[i * 4]!, data[i * 4 + 1]!, data[i * 4 + 2]!], ink, lineMix);
    data[i * 4] = c[0]; data[i * 4 + 1] = c[1]; data[i * 4 + 2] = c[2];
  }

  // 7. the outline around the union silhouette
  if (!inp.noOutline) {
    const o = inp.outline;
    const add: number[] = [];
    for (let py = 0; py < h; py++) {
      for (let px = 0; px < w; px++) {
        const i = py * w + px;
        if (mat[i]! >= 0) continue;
        if ((px > 0 && mat[i - 1]! >= 0) || (px < w - 1 && mat[i + 1]! >= 0) ||
          (py > 0 && mat[i - w]! >= 0) || (py < h - 1 && mat[i + w]! >= 0)) add.push(i);
      }
    }
    for (const i of add) {
      data[i * 4] = o[0]; data[i * 4 + 1] = o[1]; data[i * 4 + 2] = o[2]; data[i * 4 + 3] = 255;
    }
  }

  return { width: w, height: h, data, anchorX: ox, anchorY: oy };
}
