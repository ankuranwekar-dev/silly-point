/** Helpers that collect rig-space parts and stamps for one figure. */
import { KIND_CAP, KIND_ELLIPSE } from './raster';
import type { GroupInfo, Part, Stamp } from './raster';
import type { Rgb } from './palette';

export const G = {
  LEG_FAR: 0, LEG_NEAR: 1, ARM_BACK: 2, TORSO: 3, ARM_FAR: 4, BAT: 5, ARM_NEAR: 6, HEAD: 7, PROP: 8,
} as const;

export const GROUPS: GroupInfo[] = [
  { z: 1, line: false },   // LEG_FAR
  { z: 2, line: true },    // LEG_NEAR
  { z: 2.5, line: false }, // ARM_BACK
  { z: 3, line: true },    // TORSO
  { z: 4, line: true },    // ARM_FAR
  { z: 5, line: true },    // BAT
  { z: 6, line: true },    // ARM_NEAR
  { z: 7, line: true },    // HEAD
  { z: 8, line: false },   // PROP
];

export type V2 = [number, number];
export const rad = (d: number): number => (d * Math.PI) / 180;
/** Direction for a screen angle: 0 = down, 90 = right, 180 = up. */
export const dirOf = (deg: number): V2 => [Math.sin(rad(deg)), -Math.cos(rad(deg))];

export interface PartOpts { flat?: boolean; tag?: number; thin?: boolean }

export class Builder {
  parts: Part[] = [];
  stamps: Stamp[] = [];
  scale: number;
  constructor(scale: number) { this.scale = scale; }

  cap(x0: number, y0: number, r0: number, x1: number, y1: number, r1: number, mat: number, grp: number, zl: number, o: PartOpts = {}): void {
    this.parts.push({ kind: KIND_CAP, a: x0, b: y0, c: r0, d: x1, e: y1, f: r1, mat, grp, z: GROUPS[grp]!.z * 100 + zl, flat: o.flat ?? false, tag: o.tag ?? 0, thin: o.thin ?? true });
  }

  ell(cx: number, cy: number, rx: number, ry: number, rotDeg: number, mat: number, grp: number, zl: number, o: PartOpts = {}): void {
    this.parts.push({ kind: KIND_ELLIPSE, a: cx, b: cy, c: rx, d: ry, e: rad(rotDeg), f: 0, mat, grp, z: GROUPS[grp]!.z * 100 + zl, flat: o.flat ?? false, tag: o.tag ?? 0, thin: o.thin ?? false });
  }

  stamp(x: number, y: number, rgb: Rgb, need = -1, w = 1, h = 1, dx = 0, dy = 0): void {
    this.stamps.push({ x, y, w, h, rgb, need, dx, dy });
  }

  /** A one-pixel-wide line of stamps between two rig points. */
  line(x0: number, y0: number, x1: number, y1: number, rgb: Rgb, need = -1): void {
    const s = this.scale;
    const len = Math.hypot(x1 - x0, y1 - y0) * s;
    const n = Math.max(1, Math.ceil(len * 1.6));
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      this.stamp(x0 + (x1 - x0) * t, y0 + (y1 - y0) * t, rgb, need);
    }
  }

  sorted(): Part[] {
    // stable: equal z keeps insertion order
    return this.parts.map((p, i) => ({ p, i })).sort((a, b) => a.p.z - b.p.z || a.i - b.i).map((e) => e.p);
  }
}
