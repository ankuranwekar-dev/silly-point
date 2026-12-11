import { describe, expect, it } from 'vitest';
import type { Insets } from './layout';
import { computeLayout } from './layout';
import { computeTouchGeometry, DEFAULT_TOUCH_LAYOUT } from './touchgeom';

const NOTCH: Insets = { top: 0, right: 59, bottom: 21, left: 59 };
const HOME: Insets = { top: 0, right: 0, bottom: 20, left: 0 };
const NONE: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

const matrix: Array<[string, number, number, number, Insets[]]> = [
  ['iPhone 852x393@3', 852, 393, 3, [NONE, NOTCH]],
  ['iPhone Max 932x430@3', 932, 430, 3, [NONE, NOTCH]],
  ['iPhone 844x390@3', 844, 390, 3, [NONE, NOTCH]],
  ['iPad 1180x820@2', 1180, 820, 2, [NONE, HOME]],
  ['16:9 phone 640x360@3', 640, 360, 3, [NONE, NOTCH]],
  ['laptop 1366x768@1', 1366, 768, 1, [NONE]],
  ['desktop 1920x1080@1', 1920, 1080, 1, [NONE]],
];

describe('touch-aware layout', () => {
  it('picks the expected scales', () => {
    expect(computeLayout(852, 393, 3, NONE, true)).toMatchObject({ scale: 4, touchMode: 'gutter' });
    expect(computeLayout(852, 393, 3, NONE, false)).toMatchObject({ scale: 5, touchMode: 'off' });
    expect(computeLayout(640, 360, 3, NONE, true)).toMatchObject({ scale: 5, touchMode: 'overlay' });
    expect(computeLayout(932, 430, 3, NONE, true)).toMatchObject({ scale: 5, touchMode: 'gutter' });
    expect(computeLayout(852, 393, 3, NONE, true).gutters.left).toBeCloseTo(170);
  });
  it('keeps the picture at least 62% of the viewport height in gutter mode', () => {
    for (const [, w, h, dpr, insList] of matrix) for (const ins of insList) {
      const l = computeLayout(w, h, dpr, ins, true);
      if (l.touchMode === 'gutter') expect(l.game.h).toBeGreaterThanOrEqual(0.62 * h);
    }
  });

  for (const [name, w, h, dpr, insList] of matrix) {
    for (const ins of insList) {
      const tag = `${name} insets=${ins.left}/${ins.bottom}`;
      it(`${tag}: controls fit, never overlap, avoid the picture in gutter mode`, () => {
        const l = computeLayout(w, h, dpr, ins, true);
        const g = computeTouchGeometry(l, { ...DEFAULT_TOUCH_LAYOUT, buttons: { ...DEFAULT_TOUCH_LAYOUT.buttons, replay: 'RPL' } });
        const circles: Array<{ id: string; cx: number; cy: number; r: number; hitR: number }> = g.buttons.map((b) => ({ id: b.action, ...b }));
        if (g.dpad) circles.push({ id: 'dpad', cx: g.dpad.cx, cy: g.dpad.cy, r: g.dpad.r, hitR: g.dpad.hitR });
        expect(circles.length).toBe(8);
        for (const c of circles) {
          expect(c.hitR * 2, c.id).toBeGreaterThanOrEqual(56);
          // drawn circle and hit area both inside viewport and safe area
          for (const rad of [c.r, c.hitR]) {
            expect(c.cx - rad, `${c.id} left`).toBeGreaterThanOrEqual(ins.left - 1e-6);
            expect(c.cx + rad, `${c.id} right`).toBeLessThanOrEqual(w - ins.right + 1e-6);
            expect(c.cy - rad, `${c.id} top`).toBeGreaterThanOrEqual(ins.top - 1e-6);
            expect(c.cy + rad, `${c.id} bottom`).toBeLessThanOrEqual(h - ins.bottom + 1e-6);
          }
        }
        for (let i = 0; i < circles.length; i++) for (let j = i + 1; j < circles.length; j++) {
          const a = circles[i]!, b = circles[j]!;
          expect(Math.hypot(a.cx - b.cx, a.cy - b.cy), `${a.id}/${b.id}`).toBeGreaterThanOrEqual(a.r + b.r);
        }
        if (l.touchMode === 'gutter') {
          const gm = l.game;
          for (const c of circles) {
            const nx = Math.max(gm.x, Math.min(c.cx, gm.x + gm.w));
            const ny = Math.max(gm.y, Math.min(c.cy, gm.y + gm.h));
            expect(Math.hypot(c.cx - nx, c.cy - ny), `${c.id} vs picture`).toBeGreaterThanOrEqual(c.hitR - 1e-6);
          }
        }
      });
    }
  }
});
