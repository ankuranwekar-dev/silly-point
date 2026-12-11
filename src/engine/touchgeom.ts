/** Pure touch-control geometry and hit testing, in CSS pixels. No DOM. */
import type { Action, Dir8 } from '../core/types';
import type { Insets, Layout } from './layout';

export interface TouchLayout {
  dpad: boolean;
  buttons: Partial<Record<Action, string>>;
}

export const DEFAULT_TOUCH_LAYOUT: TouchLayout = {
  dpad: true,
  buttons: { a: 'A', b: 'B', c: 'C', run: 'RUN', back: 'BACK', pause: 'II' },
};

export interface TouchButton {
  action: Action;
  label: string;
  cx: number;
  cy: number;
  /** Drawn radius. */
  r: number;
  /** Hit radius; at least 28 css px so the area is >= 56 across. */
  hitR: number;
}

export interface DpadGeom { cx: number; cy: number; r: number; deadR: number; hitR: number }

export interface TouchGeometry {
  unit: number;
  mode: 'gutter' | 'overlay';
  dpad: DpadGeom | null;
  buttons: TouchButton[];
}

export const DPAD_DEAD_FRACTION = 0.28;
export const MIN_HIT_RADIUS = 28;

const DIRS: Dir8[] = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

/** Screen-relative direction of an offset from the pad centre (y down). null inside the dead zone. */
export function dpadDir(dx: number, dy: number, radius: number, deadFraction = DPAD_DEAD_FRACTION): Dir8 {
  if (Math.hypot(dx, dy) < radius * deadFraction) return null;
  const deg = (Math.atan2(dx, -dy) * 180) / Math.PI; // 0 = up, clockwise
  const sector = Math.round(deg / 45);
  return DIRS[((sector % 8) + 8) % 8] ?? null;
}

/** Which arrow actions a direction implies. */
export function dirActions(d: Dir8): Action[] {
  if (!d) return [];
  const out: Action[] = [];
  if (d.includes('N')) out.push('up');
  if (d.includes('S')) out.push('down');
  if (d.includes('E')) out.push('right');
  if (d.includes('W')) out.push('left');
  return out;
}

/** Held arrow set to a Dir8 (opposites cancel). */
export function arrowsToDir(up: boolean, down: boolean, left: boolean, right: boolean): Dir8 {
  const v = up === down ? 0 : up ? -1 : 1;
  const h = left === right ? 0 : left ? -1 : 1;
  const key = `${v}${h}`;
  const map: Record<string, Dir8> = {
    '-10': 'N', '-11': 'NE', '01': 'E', '11': 'SE', '10': 'S', '1-1': 'SW', '0-1': 'W', '-1-1': 'NW', '00': null,
  };
  return map[key] ?? null;
}

export const CONTROL_MARGIN = 8;
const GAP = 4;
const MIN_DD = 44;
const MAX_DD = 64;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/**
 * Right cluster, two columns wide, from the bottom: B A / C (centred) / BACK RUN.
 * Left: D-pad bottom-left, pause (and replay below it) top-left. All sizes derive from the
 * width of the region each cluster may use, so nothing can spill past the gutter, the safe
 * area or the screen. Drawn size shrinks to fit; hit radii stay at least 28 css px.
 */
export function computeTouchGeometry(layout: Layout, tl: TouchLayout): TouchGeometry {
  const ins: Insets = layout.insets;
  const M = CONTROL_MARGIN;
  const x0 = ins.left;
  const x1 = layout.cssWidth - ins.right;
  const y0 = ins.top;
  const y1 = layout.cssHeight - ins.bottom;
  const usableH = y1 - y0;
  const gutterMode = layout.touchMode === 'gutter';
  const overlayDd = clamp(layout.cssHeight * 0.14, MIN_DD, 60);
  const wl = gutterMode ? layout.game.x - x0 : 2 * overlayDd + GAP + 2 * M;
  const wr = gutterMode ? x1 - (layout.game.x + layout.game.w) : 2 * overlayDd + GAP + 2 * M;
  const dd = Math.min(
    clamp((Math.min(wl, wr) - 2 * M - GAP) / 2, MIN_DD, MAX_DD),
    (usableH - 2 * M - 2 * GAP) / 3,
  );
  const r = dd / 2;

  let dpad: DpadGeom | null = null;
  if (tl.dpad) {
    const rMax = (usableH - 2 * M - (2 * dd + GAP) - 8) / 2;
    const rr = Math.min(gutterMode ? (wl - 2 * M) / 2 : clamp(layout.cssHeight * 0.19, 46, 76), layout.cssHeight * 0.2, rMax);
    dpad = { cx: x0 + M + rr, cy: y1 - M - rr, r: rr, deadR: rr * DPAD_DEAD_FRACTION, hitR: rr + M };
  }

  const buttons: TouchButton[] = [];
  const add = (action: Action, cx: number, cy: number): void => {
    const label = tl.buttons[action];
    if (label === undefined) return;
    buttons.push({ action, label, cx, cy, r, hitR: Math.max(MIN_HIT_RADIUS, r + 4) });
  };
  const colR = x1 - M - r;
  const colL = colR - dd - GAP;
  const colM = (colL + colR) / 2;
  const row0 = y1 - M - r;
  const pitch = dd + GAP;
  add('b', colL, row0);
  add('a', colR, row0);
  add('c', colM, row0 - pitch);
  add('back', colL, row0 - 2 * pitch);
  add('run', colR, row0 - 2 * pitch);
  add('pause', x0 + M + r, y0 + M + r);
  add('replay', x0 + M + r, y0 + M + r + pitch);
  return { unit: dd, mode: gutterMode ? 'gutter' : 'overlay', dpad, buttons };
}

export type TouchHit = { kind: 'dpad' } | { kind: 'button'; action: Action } | null;

export function hitTest(g: TouchGeometry, x: number, y: number): TouchHit {
  let best: TouchButton | null = null;
  let bestD = Infinity;
  for (const b of g.buttons) {
    const d = Math.hypot(x - b.cx, y - b.cy);
    if (d <= b.hitR && d < bestD) { best = b; bestD = d; }
  }
  if (best) return { kind: 'button', action: best.action };
  if (g.dpad && Math.hypot(x - g.dpad.cx, y - g.dpad.cy) <= g.dpad.hitR) return { kind: 'dpad' };
  return null;
}
