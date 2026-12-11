import { describe, expect, it } from 'vitest';
import * as d from './dmath';

function sample(n: number, lo: number, hi: number): number[] {
  // Fixed, evenly spread samples (no randomness in tests).
  return Array.from({ length: n }, (_, i) => lo + ((hi - lo) * (i + 0.5)) / n);
}

function close(a: number, b: number, tol = 1e-13): void {
  const scale = Math.max(1, Math.abs(b));
  expect(Math.abs(a - b) / scale).toBeLessThan(tol);
}

describe('dmath matches Math to ~1e-13', () => {
  it('sin / cos / tan', () => {
    for (const x of sample(4001, -50, 50)) {
      close(d.sin(x), Math.sin(x));
      close(d.cos(x), Math.cos(x));
    }
    for (const x of sample(500, -1.5, 1.5)) close(d.tan(x), Math.tan(x), 1e-12);
  });

  it('exp / log / pow', () => {
    for (const x of sample(2001, -40, 40)) close(d.exp(x), Math.exp(x));
    for (const x of sample(2001, 1e-6, 1e6)) close(d.log(x), Math.log(x));
    close(d.log(1), 0);
    expect(d.log(0)).toBe(-Infinity);
    expect(Number.isNaN(d.log(-1))).toBe(true);
    for (const a of sample(50, 0.1, 20)) {
      for (const b of sample(20, -3, 3)) close(d.pow(a, b), Math.pow(a, b), 1e-12);
    }
    expect(d.pow(2, 10)).toBe(1024);
    expect(d.pow(-3, 3)).toBe(-27);
    expect(d.pow(5, 0)).toBe(1);
  });

  it('atan / atan2 / asin / acos', () => {
    for (const x of sample(4001, -100, 100)) close(d.atan(x), Math.atan(x));
    for (const y of sample(41, -5, 5)) {
      for (const x of sample(41, -5, 5)) close(d.atan2(y, x), Math.atan2(y, x));
    }
    expect(d.atan2(0, -1)).toBeCloseTo(Math.PI, 15);
    expect(d.atan2(1, 0)).toBeCloseTo(Math.PI / 2, 15);
    for (const x of sample(401, -1, 1)) {
      close(d.asin(x), Math.asin(x), 1e-12);
      close(d.acos(x), Math.acos(x), 1e-12);
    }
  });
});
