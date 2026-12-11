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

/** Arc of A/B/C around the bottom-right corner; positions in units from that corner. */
const ARC: Partial<Record<Action, [number, number]>> = {
  b: [-1.76, -0.37], a: [-1.27, -1.27], c: [-0.37, -1.76],
};

export function computeTouchGeometry(layout: Layout, tl: TouchLayout): TouchGeometry {
  const ins: Insets = layout.insets;
  const unit = Math.max(56, Math.min(76, layout.cssHeight * 0.15));
  const m = Math.max(8, unit * 0.2);
  const left = ins.left + m;
  const right = layout.cssWidth - ins.right - m;
  const bottom = layout.cssHeight - ins.bottom - m;
  const top = ins.top + m;
  const r = unit / 2;

  let dpad: DpadGeom | null = null;
  if (tl.dpad) {
    const R = unit * 1.3;
    dpad = { cx: left + R, cy: bottom - R, r: R, deadR: R * DPAD_DEAD_FRACTION, hitR: R * 1.25 };
  }

  const buttons: TouchButton[] = [];
  const add = (action: Action, cx: number, cy: number, rr = r): void => {
    const label = tl.buttons[action];
    if (label === undefined) return;
    buttons.push({ action, label, cx, cy, r: rr, hitR: Math.max(MIN_HIT_RADIUS, rr + 4) });
  };
  for (const act of ['a', 'b', 'c'] as const) {
    const o = ARC[act]!;
    add(act, right + o[0] * unit, bottom + o[1] * unit);
  }
  add('run', right - 0.5 * unit, bottom - 3.0 * unit);
  add('back', right - 1.65 * unit, bottom - 3.0 * unit);
  add('pause', left + 0.5 * unit, top + 0.5 * unit);
  add('replay', left + 1.65 * unit, top + 0.5 * unit);
  return { unit, dpad, buttons };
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
