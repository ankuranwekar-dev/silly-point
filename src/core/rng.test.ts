import { describe, expect, it } from 'vitest';
import { createRng, hashSeed } from './rng';

describe('rng', () => {
  it('is deterministic for a seed', () => {
    const a = createRng(42);
    const b = createRng(42);
    for (let i = 0; i < 1000; i++) expect(a.next()).toBe(b.next());
  });

  it('differs between nearby seeds', () => {
    const a = createRng(1);
    const b = createRng(2);
    let same = 0;
    for (let i = 0; i < 100; i++) if (a.next() === b.next()) same++;
    expect(same).toBe(0);
  });

  it('produces a sane uniform distribution', () => {
    const r = createRng(7);
    const buckets = new Array(10).fill(0) as number[];
    for (let i = 0; i < 100000; i++) {
      const x = r.next();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      buckets[Math.floor(x * 10)]! += 1;
    }
    for (const n of buckets) expect(Math.abs(n - 10000)).toBeLessThan(500);
  });

  it('normal has the right mean and spread', () => {
    const r = createRng(99);
    let sum = 0;
    let sq = 0;
    const n = 50000;
    for (let i = 0; i < n; i++) {
      const x = r.normal(5, 2);
      sum += x;
      sq += x * x;
    }
    const mean = sum / n;
    const sd = Math.sqrt(sq / n - mean * mean);
    expect(mean).toBeCloseTo(5, 1);
    expect(sd).toBeCloseTo(2, 1);
  });

  it('int is inclusive and in range', () => {
    const r = createRng(3);
    const seen = new Set<number>();
    for (let i = 0; i < 2000; i++) {
      const x = r.int(1, 6);
      expect(x).toBeGreaterThanOrEqual(1);
      expect(x).toBeLessThanOrEqual(6);
      seen.add(x);
    }
    expect(seen.size).toBe(6);
  });

  it('fork is stable and does not advance the parent', () => {
    const a = createRng(5);
    const b = createRng(5);
    const fa = a.fork('fielding');
    expect(a.next()).toBe(b.next());
    expect(fa.next()).toBe(createRng(5).fork('fielding').next());
  });

  it('state round-trips', () => {
    const a = createRng(11);
    a.next();
    const s = a.getState();
    const x = a.next();
    a.setState(s);
    expect(a.next()).toBe(x);
  });

  it('hashSeed is stable and sensitive', () => {
    expect(hashSeed(1, 2, 3)).toBe(hashSeed(1, 2, 3));
    expect(hashSeed(1, 2, 3)).not.toBe(hashSeed(1, 2, 4));
    expect(hashSeed('a', 1)).not.toBe(hashSeed('b', 1));
    expect(hashSeed(1.5)).not.toBe(hashSeed(1));
  });
});
