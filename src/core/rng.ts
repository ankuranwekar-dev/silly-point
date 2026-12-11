/**
 * Seeded, deterministic random numbers for the simulation (sfc32).
 * Never use Math.random in simulation code.
 */
import { cos, log, sqrt, TAU } from './dmath';

export interface Rng {
  /** Uniform in [0, 1). */
  next(): number;
  /** Uniform in [min, max). */
  float(min: number, max: number): number;
  /** Uniform integer in [min, max] inclusive. */
  int(min: number, max: number): number;
  /** true with probability p. */
  chance(p: number): boolean;
  /** Normal distribution (Box–Muller). */
  normal(mean?: number, sd?: number): number;
  pick<T>(items: readonly T[]): T;
  /** Weighted pick; weights need not sum to 1. */
  weighted<T>(items: readonly T[], weights: readonly number[]): T;
  shuffle<T>(items: readonly T[]): T[];
  /** An independent stream derived from this one's seed and a label. Does not advance this stream. */
  fork(label: string | number): Rng;
  /** Internal state, for saving and restoring. */
  getState(): [number, number, number, number];
  setState(s: readonly [number, number, number, number]): void;
}

const hashF64 = new Float64Array(1);
const hashU32 = new Uint32Array(hashF64.buffer);

/** 32-bit hash of any mix of numbers and strings (cyrb-style mixing). */
export function hashSeed(...parts: Array<number | string>): number {
  let h1 = 0xdeadbeef ^ parts.length;
  let h2 = 0x41c6ce57 ^ parts.length;
  const mix = (c: number) => {
    h1 = Math.imul(h1 ^ c, 2654435761);
    h2 = Math.imul(h2 ^ c, 1597334677);
  };
  for (const part of parts) {
    if (typeof part === 'number') {
      // Mix the full 64-bit IEEE pattern so non-integers and large numbers hash distinctly.
      hashF64[0] = part === 0 ? 0 : part; // fold -0 into 0
      mix(hashU32[0]!);
      mix(hashU32[1]!);
      mix(0x9e3779b9);
    } else {
      for (let i = 0; i < part.length; i++) mix(part.charCodeAt(i));
      mix(0x85ebca6b);
    }
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h1 ^ h2) >>> 0;
}

export function createRng(seed: number): Rng {
  const base = seed >>> 0;
  let a = 0x9e3779b9;
  let b = 0x243f6a88;
  let c = 0xb7e15162;
  let d = base;

  // sfc32 (Chris Doty-Humphrey's Small Fast Counting generator).
  function nextU32(): number {
    a |= 0; b |= 0; c |= 0; d |= 0;
    const t = (((a + b) | 0) + d) | 0;
    d = (d + 1) | 0;
    a = b ^ (b >>> 9);
    b = (c + (c << 3)) | 0;
    c = (c << 21) | (c >>> 11);
    c = (c + t) | 0;
    return t >>> 0;
  }
  // Warm up so similar seeds diverge.
  for (let i = 0; i < 15; i++) nextU32();

  let spareNormal: number | null = null;

  const rng: Rng = {
    next: () => nextU32() / 4294967296,
    float: (lo, hi) => lo + (hi - lo) * rng.next(),
    int: (lo, hi) => lo + Math.floor(rng.next() * (hi - lo + 1)),
    chance: (p) => rng.next() < p,
    normal: (mean = 0, sd = 1) => {
      if (spareNormal !== null) {
        const z = spareNormal;
        spareNormal = null;
        return mean + sd * z;
      }
      let u = rng.next();
      while (u <= 1e-12) u = rng.next();
      const v = rng.next();
      const mag = sqrt(-2 * log(u));
      spareNormal = mag * cos(TAU * v + TAU / 4); // the second, independent Box–Muller value (-sin θ)
      return mean + sd * mag * cos(TAU * v);
    },
    pick: (items) => {
      if (items.length === 0) throw new Error('rng.pick: empty list');
      return items[Math.floor(rng.next() * items.length)]!;
    },
    weighted: (items, weights) => {
      if (items.length === 0 || items.length !== weights.length) throw new Error('rng.weighted: bad input');
      let total = 0;
      for (const w of weights) total += Math.max(0, w);
      if (total <= 0) return items[0]!;
      let roll = rng.next() * total;
      for (let i = 0; i < items.length; i++) {
        roll -= Math.max(0, weights[i]!);
        if (roll < 0) return items[i]!;
      }
      return items[items.length - 1]!;
    },
    shuffle: (items) => {
      const out = items.slice();
      for (let i = out.length - 1; i > 0; i--) {
        const j = Math.floor(rng.next() * (i + 1));
        const tmp = out[i]!;
        out[i] = out[j]!;
        out[j] = tmp;
      }
      return out;
    },
    fork: (label) => createRng(hashSeed(base, label)),
    getState: () => [a >>> 0, b >>> 0, c >>> 0, d >>> 0],
    setState: (s) => {
      [a, b, c, d] = s;
      spareNormal = null;
    },
  };
  return rng;
}
