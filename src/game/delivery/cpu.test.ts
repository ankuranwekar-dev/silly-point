import { describe, expect, it } from 'vitest';
import { DIFFICULTY, VARIATIONS_BY_STYLE, createRng, hashSeed, offSign } from '../../core';
import type { Difficulty } from '../../core';
import { TEAMS } from '../../data';
import { TUNING } from '../../sim/physics';
import { pickCpuDelivery, pickCpuShot } from './cpu';

const DIFFS = Object.keys(DIFFICULTY) as Difficulty[];
const bowlers = TEAMS.flatMap((t) => t.squad).filter((p) => p.bowling);
const batters = TEAMS.flatMap((t) => t.squad);

describe('CPU delivery picker', () => {
  it('always produces a legal plan for every bowler in the game', () => {
    let n = 0;
    for (const b of bowlers) {
      for (const d of DIFFS) {
        for (let i = 0; i < 6; i++) {
          const rng = createRng(hashSeed(b.id, d, i));
          const striker = batters[(n++ * 7) % batters.length]!;
          const { plan } = pickCpuDelivery(rng, b, striker, d);
          expect(plan.bowlerId).toBe(b.id);
          expect(b.bowling!.variations).toContain(plan.variation);
          expect(VARIATIONS_BY_STYLE[b.bowling!.style]).toContain(plan.variation);
          expect(['over', 'round']).toContain(plan.side);
          expect(plan.target.y).toBeGreaterThanOrEqual(TUNING.aimYMin);
          expect(plan.target.y).toBeLessThanOrEqual(TUNING.aimYMax);
          expect(Math.abs(plan.target.x)).toBeLessThanOrEqual(TUNING.aimXMax);
          expect(plan.releaseError).toBeGreaterThanOrEqual(-1);
          expect(plan.releaseError).toBeLessThanOrEqual(1);
        }
      }
    }
  });

  it('is deterministic for a seed and varies across seeds', () => {
    const b = bowlers[0]!;
    const s = batters[3]!;
    const a = pickCpuDelivery(createRng(5), b, s, 'firstClass');
    const a2 = pickCpuDelivery(createRng(5), b, s, 'firstClass');
    expect(a).toEqual(a2);
    const seen = new Set<string>();
    for (let i = 0; i < 40; i++) {
      const p = pickCpuDelivery(createRng(100 + i), b, s, 'firstClass').plan;
      seen.add(`${p.variation}|${Math.round(p.target.y)}`);
    }
    expect(seen.size).toBeGreaterThan(5);
  });

  it('mixes deliveries more at higher difficulty', () => {
    const b = bowlers.find((p) => p.bowling!.style === 'fast' && p.bowling!.variations.length >= 4)!;
    const s = batters[1]!;
    const stockShare = (d: Difficulty): number => {
      let stock = 0;
      for (let i = 0; i < 400; i++) if (pickCpuDelivery(createRng(i), b, s, d).plan.variation === 'stock') stock++;
      return stock / 400;
    };
    expect(stockShare('club')).toBeGreaterThan(stockShare('international'));
  });

  it('puts the line on the off side of either-handed batters more often than the leg side', () => {
    const b = bowlers[2]!;
    for (const bats of ['R', 'L'] as const) {
      const s = { ...batters[0]!, bats };
      let off = 0;
      for (let i = 0; i < 300; i++) {
        const x = pickCpuDelivery(createRng(i), b, s, 'firstClass').plan.target.x;
        if (x * offSign(bats) > 0) off++;
      }
      expect(off).toBeGreaterThan(160);
    }
  });
});

describe('CPU batter', () => {
  const base = { striker: batters[0]!, spin: false, difficulty: 'firstClass' as Difficulty, gameSpeed: 0.7 };

  it('leaves most balls far outside off stump and plays balls on the stumps', () => {
    const off = offSign(base.striker.bats);
    let left = 0;
    let played = 0;
    for (let i = 0; i < 200; i++) {
      const wide = pickCpuShot({ ...base, predictedPitch: { x: 1.4 * off, y: 5 }, arrivalTick: 120 }, createRng(i));
      if (wide.input === null) left++;
      const straight = pickCpuShot({ ...base, predictedPitch: { x: 0, y: 5 }, arrivalTick: 120 }, createRng(i));
      if (straight.input !== null) played++;
    }
    expect(left).toBeGreaterThan(150);
    expect(played).toBeGreaterThan(190);
  });

  it('presses at a sensible tick close to the ideal one', () => {
    const ticks: number[] = [];
    for (let i = 0; i < 300; i++) {
      const p = pickCpuShot({ ...base, predictedPitch: { x: 0.1, y: 5 }, arrivalTick: 130 }, createRng(i));
      if (p.input) { expect(p.input.tick).toBeGreaterThanOrEqual(1); ticks.push(p.input.tick); }
    }
    const mean = ticks.reduce((a, b) => a + b, 0) / ticks.length;
    expect(Math.abs(mean - (130 - TUNING.swingTicks))).toBeLessThan(4);
  });

  it('makes more timing mistakes at Club than International', () => {
    const spread = (d: Difficulty): number => {
      const t: number[] = [];
      for (let i = 0; i < 300; i++) {
        const p = pickCpuShot({ ...base, difficulty: d, predictedPitch: { x: 0.1, y: 5 }, arrivalTick: 130 }, createRng(i));
        if (p.input) t.push(p.input.tick);
      }
      const m = t.reduce((a, b) => a + b, 0) / t.length;
      return Math.sqrt(t.reduce((a, b) => a + (b - m) * (b - m), 0) / t.length);
    };
    // Windows are wider at Club in real time and error is scaled up; both push the spread up.
    expect(spread('club')).toBeGreaterThan(spread('international'));
  });
});
