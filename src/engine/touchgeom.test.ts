import { describe, expect, it } from 'vitest';
import { computeLayout } from './layout';
import type { TouchLayout } from './touchgeom';
import { arrowsToDir, computeTouchGeometry, dirActions, dpadDir, hitTest, DEFAULT_TOUCH_LAYOUT } from './touchgeom';

describe('dpadDir', () => {
  const R = 100;
  it('maps eight sectors (screen y is down)', () => {
    expect(dpadDir(0, -80, R)).toBe('N');
    expect(dpadDir(60, -60, R)).toBe('NE');
    expect(dpadDir(80, 0, R)).toBe('E');
    expect(dpadDir(60, 60, R)).toBe('SE');
    expect(dpadDir(0, 80, R)).toBe('S');
    expect(dpadDir(-60, 60, R)).toBe('SW');
    expect(dpadDir(-80, 0, R)).toBe('W');
    expect(dpadDir(-60, -60, R)).toBe('NW');
  });
  it('splits sectors at 22.5 degrees', () => {
    const at = (deg: number): ReturnType<typeof dpadDir> => {
      const rad = (deg * Math.PI) / 180;
      return dpadDir(Math.sin(rad) * 80, -Math.cos(rad) * 80, R);
    };
    expect(at(22)).toBe('N');
    expect(at(23)).toBe('NE');
    expect(at(67)).toBe('NE');
    expect(at(68)).toBe('E');
    expect(at(-22)).toBe('N');
    expect(at(-23)).toBe('NW');
  });
  it('has a dead zone', () => {
    expect(dpadDir(0, 0, R)).toBeNull();
    expect(dpadDir(10, -10, R)).toBeNull();
    expect(dpadDir(0, -30, R)).toBe('N');
  });
  it('round-trips through arrow actions', () => {
    for (const d of ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'] as const) {
      const a = dirActions(d);
      expect(arrowsToDir(a.includes('up'), a.includes('down'), a.includes('left'), a.includes('right'))).toBe(d);
    }
    expect(arrowsToDir(true, true, false, false)).toBeNull();
  });
});

describe('touch geometry', () => {
  const layout = computeLayout(852, 393, 3, { top: 0, right: 59, bottom: 21, left: 59 });
  const g = computeTouchGeometry(layout, DEFAULT_TOUCH_LAYOUT);

  it('hit areas are at least 56 css px across', () => {
    for (const b of g.buttons) expect(b.hitR * 2).toBeGreaterThanOrEqual(56);
    expect(g.dpad!.hitR * 2).toBeGreaterThanOrEqual(56);
  });
  it('keeps controls inside the safe area and the screen', () => {
    for (const b of g.buttons) {
      expect(b.cx - b.r).toBeGreaterThanOrEqual(59);
      expect(b.cx + b.r).toBeLessThanOrEqual(852 - 59);
      expect(b.cy + b.r).toBeLessThanOrEqual(393 - 21);
      expect(b.cy - b.r).toBeGreaterThanOrEqual(0);
    }
  });
  it('buttons do not overlap each other', () => {
    for (let i = 0; i < g.buttons.length; i++) for (let j = i + 1; j < g.buttons.length; j++) {
      const a = g.buttons[i]!, b = g.buttons[j]!;
      expect(Math.hypot(a.cx - b.cx, a.cy - b.cy)).toBeGreaterThan(a.r + b.r - 1);
    }
  });
  it('only shows what the layout asks for', () => {
    const tl: TouchLayout = { dpad: false, buttons: { a: 'BOWL', b: 'TYPE', c: 'SIDE' } };
    const gg = computeTouchGeometry(layout, tl);
    expect(gg.dpad).toBeNull();
    expect(gg.buttons.map((b) => b.label).sort()).toEqual(['BOWL', 'SIDE', 'TYPE']);
  });
  it('hit tests buttons and the pad', () => {
    const a = g.buttons.find((b) => b.action === 'a')!;
    expect(hitTest(g, a.cx, a.cy)).toEqual({ kind: 'button', action: 'a' });
    expect(hitTest(g, g.dpad!.cx, g.dpad!.cy)).toEqual({ kind: 'dpad' });
    expect(hitTest(g, 426, 100)).toBeNull();
  });
});
