/**
 * The CPU's side of a ball: a bowler picking a delivery and a marker, and a batter picking a
 * shot and a moment to play it. Both draw only from a seeded Rng, so a ball can be replayed.
 * (Presentation-side code, but kept free of Math.random for exactly that reason.)
 */
import { DIFFICULTY, SIM_DT, isPace, offSign } from '../../core';
import type { Difficulty, Dir8, Player, ShotButton, ShotInput, Variation, Vec2, DeliveryPlan } from '../../core';
import type { Rng } from '../../core';
import { TUNING, bowlingOf } from '../../sim/physics';
import { CPU } from './tuning';

export type LengthName = 'yorker' | 'full' | 'good' | 'short' | 'bouncer';

/** Pitching-point ranges (metres from the middle of the pitch; larger y is fuller). */
const LENGTH_Y: Record<LengthName, readonly [number, number]> = {
  yorker: [8.4, 9.2], full: [6.0, 7.8], good: [4.3, 5.5], short: [2.8, 4.0], bouncer: [1.2, 2.4],
};

const PACE_LENGTHS: readonly LengthName[] = ['yorker', 'full', 'good', 'short', 'bouncer'];
const SPIN_LENGTHS: readonly LengthName[] = ['full', 'good', 'short'];

export interface CpuDelivery {
  plan: DeliveryPlan;
  length: LengthName;
}

/** Delivery weights: the stock ball most of the time, more variety as the CPU gets craftier. */
function variationWeights(bowler: Player, difficulty: Difficulty): { items: Variation[]; weights: number[] } {
  const bw = bowlingOf(bowler);
  const craft = DIFFICULTY[difficulty].cpuCraft;
  const items = bw.variations.includes('stock') ? [...bw.variations] : ['stock' as Variation, ...bw.variations];
  const weights = items.map((v) => {
    if (v === 'stock') return 5 - 3.2 * craft;
    if (v === 'effort') return 0.25 + 0.4 * craft;
    if (v === 'slower') return 0.5 + 0.9 * craft;
    return 1.2 + 1.3 * craft;
  });
  return { items, weights };
}

function lengthWeights(spin: boolean, craft: number): { items: readonly LengthName[]; weights: number[] } {
  if (spin) return { items: SPIN_LENGTHS, weights: [0.22 + 0.1 * craft, 0.6 - 0.1 * craft, 0.18] };
  return {
    items: PACE_LENGTHS,
    // Craft means yorkers and the odd bouncer; a club-level bowler mostly bangs it in short and full by accident.
    weights: [0.05 + 0.09 * craft, 0.2, 0.48 - 0.1 * craft, 0.17, 0.06 + 0.05 * craft],
  };
}

export function pickCpuDelivery(rng: Rng, bowler: Player, striker: Player, difficulty: Difficulty): CpuDelivery {
  const bw = bowlingOf(bowler);
  const craft = DIFFICULTY[difficulty].cpuCraft;
  const spin = !isPace(bw.style);

  const v = variationWeights(bowler, difficulty);
  const variation = rng.weighted(v.items, v.weights);

  const l = lengthWeights(spin, craft);
  const length = rng.weighted(l.items, l.weights);
  const [y0, y1] = LENGTH_Y[length];
  const y = rng.float(y0, y1);

  // Line: around off stump, tightening with craft; the odd one strays wide.
  const meanOff = 0.12 + 0.2 * craft;
  const sd = 0.42 - 0.18 * craft;
  let lineOff = rng.normal(meanOff, sd);
  if (rng.chance(0.07 * (1.3 - craft))) lineOff += rng.chance(0.5) ? 1.0 : -0.9;
  lineOff = Math.max(-1.7, Math.min(1.7, lineOff));
  const x = lineOff * offSign(striker.bats);

  const side: 'over' | 'round' = rng.chance(0.12) ? 'round' : 'over';
  const sdMeter = 0.04 + 0.16 * (1 - Math.min(1, bw.skill / 99));
  const releaseError = Math.max(-1, Math.min(1, rng.normal(0, sdMeter)));

  const plan: DeliveryPlan = {
    bowlerId: bowler.id,
    variation,
    side,
    target: {
      x: Math.max(-TUNING.aimXMax, Math.min(TUNING.aimXMax, x)),
      y: Math.max(TUNING.aimYMin, Math.min(TUNING.aimYMax, y)),
    },
    releaseError,
  };
  return { plan, length };
}

// ─── The CPU batter ──────────────────────────────────────────────────────────

/** Combine a vertical and a horizontal screen component into a Dir8. */
function dirOf(v: 'N' | 'S' | '', h: 'E' | 'W' | ''): Dir8 {
  const s = `${v}${h}`;
  return s === '' ? null : (s as Dir8);
}

export interface CpuShotPlan {
  /** Null = leave. */
  input: ShotInput | null;
  /** For tests and for debugging a strange shot. */
  intent: 'leave' | 'defend' | 'drive' | 'loft' | 'pull' | 'cut' | 'flick';
}

export interface CpuShotContext {
  predictedPitch: Vec2;
  arrivalTick: number;
  striker: Player;
  spin: boolean;
  difficulty: Difficulty;
  /** Game speed as a fraction (sets the match-time width of the timing window). */
  gameSpeed: number;
}

export function pickCpuShot(ctx: CpuShotContext, rng: Rng): CpuShotPlan {
  const { striker, difficulty } = ctx;
  const spec = DIFFICULTY[difficulty];
  const off = offSign(striker.bats);
  const offH: 'E' | 'W' = off < 0 ? 'W' : 'E';
  const legH: 'E' | 'W' = off < 0 ? 'E' : 'W';
  const lineOff = ctx.predictedPitch.x * off;
  const y = ctx.predictedPitch.y;
  const rating = (ctx.spin ? striker.batting.vsSpin : striker.batting.vsPace) / 99;
  const aggression = striker.batting.aggression / 99;

  // Rolls are drawn in a fixed order so the stream does not depend on which branch is taken.
  const rLeave = rng.next();
  const rLoft = rng.next();
  const rAlt = rng.next();
  const rTime = rng.normal();

  const wide = lineOff > 1.05 || lineOff < -1.0;
  if (wide && rLeave < CPU.leaveWideChance) return { input: null, intent: 'leave' };
  // Short and quick at the body: a careful batter ducks out of it.
  if (y < 2.6 && rLeave < 0.35 + 0.3 * (1 - aggression)) return { input: null, intent: 'leave' };

  let dir: Dir8;
  let button: ShotButton = 'ground';
  let intent: CpuShotPlan['intent'] = 'drive';
  const loftChance = CPU.loftBase + 0.45 * aggression;
  if (y >= 8.3) {
    // Yorker: dig it out, or try to squeeze it away.
    dir = rAlt < 0.5 ? null : dirOf('', legH);
    button = rAlt < 0.75 ? 'defend' : 'ground';
    intent = button === 'defend' ? 'defend' : 'flick';
  } else if (y < 3.7) {
    // Short: pull or cut.
    if (lineOff > 0.45) { dir = dirOf('', offH); intent = 'cut'; } else { dir = dirOf('', legH); intent = 'pull'; }
    if (rLoft < loftChance * 0.6) { button = 'loft'; intent = 'loft'; }
  } else {
    if (lineOff > 0.7) dir = dirOf('N', offH);
    else if (lineOff > 0.25) dir = dirOf('N', offH);
    else if (lineOff > -0.2) dir = dirOf('N', '');
    else dir = dirOf('N', legH);
    if (rLoft < loftChance) { button = 'loft'; intent = 'loft'; }
    else if (rAlt < 0.18 * (1.3 - rating)) { button = 'defend'; intent = 'defend'; }
  }

  // Timing: centred on the moment that is perfect for this ball, spread by difficulty and skill.
  const goodTicks = (spec.timingGoodMs / 1000) * ctx.gameSpeed / SIM_DT;
  const sd = goodTicks * CPU.batTimingSpread * spec.cpuBatError * (1.7 - rating);
  const err = Math.round(rTime * sd);
  const tick = Math.max(1, ctx.arrivalTick - TUNING.swingTicks + err);
  return { input: { tick, dir, button }, intent };
}
