import { describe, expect, it } from 'vitest';
import { computeLayout } from './layout';

const cases: Array<[string, number, number, number, number]> = [
  // name, cssW, cssH, dpr, expected scale
  ['iPhone landscape', 852, 393, 3, 5],
  ['iPad landscape', 1180, 820, 2, 6],
  ['1366x768', 1366, 768, 1, 3],
  ['1920x1080', 1920, 1080, 1, 5],
  ['4K @2x', 1920, 1080, 2, 10],
  ['small phone', 667, 375, 2, 3],
];

describe('computeLayout', () => {
  for (const [name, w, h, dpr, scale] of cases) {
    it(`${name}: whole-number scale ${scale}, centred, gutters add up`, () => {
      const l = computeLayout(w, h, dpr);
      expect(l.scale).toBe(scale);
      expect(Number.isInteger(l.scale)).toBe(true);
      expect(l.deviceGame.w).toBe(384 * scale);
      expect(l.deviceGame.h).toBe(216 * scale);
      expect(l.deviceGame.x + l.deviceGame.w).toBeLessThanOrEqual(l.deviceWidth);
      expect(l.deviceGame.y + l.deviceGame.h).toBeLessThanOrEqual(l.deviceHeight);
      expect(Math.abs(l.gutters.left - l.gutters.right)).toBeLessThan(1.01 / dpr + 0.5);
      expect(l.gutters.left + l.game.w + l.gutters.right).toBeCloseTo(w, 5);
      expect(l.gutters.top + l.game.h + l.gutters.bottom).toBeCloseTo(h, 5);
    });
  }

  it('iPhone landscape leaves wide side gutters', () => {
    const l = computeLayout(852, 393, 3);
    expect(l.game.w).toBeCloseTo(640);
    expect(l.gutters.left).toBeCloseTo(106);
  });

  it('respects safe-area insets', () => {
    const l = computeLayout(852, 393, 3, { top: 0, right: 59, bottom: 21, left: 59 });
    expect(l.deviceGame.x).toBeGreaterThanOrEqual(59 * 3);
    expect(l.deviceGame.x + l.deviceGame.w).toBeLessThanOrEqual((852 - 59) * 3);
    expect(l.deviceGame.y + l.deviceGame.h).toBeLessThanOrEqual((393 - 21) * 3);
  });

  it('falls back to a fractional scale when the window is smaller than the picture', () => {
    const l = computeLayout(300, 200, 1);
    expect(l.scale).toBeLessThan(1);
    expect(l.deviceGame.w).toBeLessThanOrEqual(300);
    expect(l.deviceGame.h).toBeLessThanOrEqual(200);
  });
});
