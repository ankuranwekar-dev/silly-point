/**
 * Where the batter's pads, body and stumps are, and the laws that depend on
 * geometry: what the ball hits first, LBW, wides and no-balls.
 */
import {
  BALL_RADIUS, STRIKER_CREASE_Y, STUMPS_HALF_WIDTH, STUMPS_HEIGHT, WIDE_LINE_ONEDAY, WIDE_LINE_TEST,
  HALF_PITCH, legSign, offSign,
} from '../../core/constants';
import { abs } from '../../core/dmath';
import type { Rng } from '../../core/rng';
import type { Format, Hand, NoBallReason } from '../../core/types';
import { crossingY, type Crossing, type Path } from './flight';
import { TUNING } from './tuning';

export interface BatterGeometry {
  /** x of the middle of the pads and of the body, this ball. */
  padCx: number;
  bodyCx: number;
}

export function makeBatterGeometry(bats: Hand, rng: Rng): BatterGeometry {
  return {
    padCx: legSign(bats) * TUNING.padCentreX + rng.normal(0, TUNING.padJitter),
    bodyCx: legSign(bats) * TUNING.bodyCentreX,
  };
}

/** y of the contact plane for a foot. */
export function planeY(foot: 'front' | 'back'): number {
  return STRIKER_CREASE_Y + (foot === 'front' ? TUNING.frontFootPlane : TUNING.backFootPlane);
}

/** y at which the ball meets the pads: just behind the bat, or the stance if no shot is played. */
export function padY(foot: 'front' | 'back' | null): number {
  return foot === null ? TUNING.padYStance : planeY(foot) + TUNING.padBehindPlane;
}

export type ImpactKind = 'pad' | 'body' | 'stumps' | 'keeper';

export interface NaturalImpact {
  kind: ImpactKind;
  tick: number;
  at: Crossing;
}

/** Whether a ball at (x, z) at the stump line hits the stumps, with the ball's size less `margin`. */
export function hitsStumps(x: number, z: number, margin: number): boolean {
  return abs(x) <= STUMPS_HALF_WIDTH + BALL_RADIUS - margin && z <= STUMPS_HEIGHT + BALL_RADIUS - margin && z > 0;
}

/**
 * The first thing the ball meets if the bat does not: pad, body, stumps or,
 * failing all those, the keeper's gloves.
 */
export function findImpact(path: Path, geo: BatterGeometry, foot: 'front' | 'back' | null, keeperY: number): NaturalImpact {
  const c = crossingY(path, padY(foot));
  if (c) {
    if (c.z <= TUNING.padTop && abs(c.x - geo.padCx) <= TUNING.padHalfWidth + BALL_RADIUS) {
      return { kind: 'pad', tick: c.tick, at: c };
    }
    if (c.z > TUNING.padTop && c.z <= TUNING.bodyTop && abs(c.x - geo.bodyCx) <= TUNING.bodyHalfWidth + BALL_RADIUS) {
      return { kind: 'body', tick: c.tick, at: c };
    }
  }
  const s = crossingY(path, HALF_PITCH);
  if (s && hitsStumps(s.x, s.z, 0)) return { kind: 'stumps', tick: s.tick, at: s };
  const k = crossingY(path, keeperY) ?? lastSample(path);
  return { kind: 'keeper', tick: k.tick, at: k };
}

function lastSample(path: Path): Crossing {
  const k = path.n - 1;
  const o = k * 8;
  const d = path.data;
  return { t: k, tick: k, x: d[o]!, z: d[o + 2]!, vx: d[o + 3]!, vy: d[o + 4]!, vz: d[o + 5]! };
}

export interface LbwVerdict {
  /** The ball struck the pad in a way worth appealing. */
  appeal: boolean;
  out: boolean;
}

/**
 * LBW: not out if it pitched outside leg, or struck outside off while a shot was
 * offered; out only if the path on to the stumps would hit them with the umpire's
 * margin to spare.
 */
export function lbwVerdict(path: Path, impactX: number, bats: Hand, shotOffered: boolean): LbwVerdict {
  const proj = crossingY(path, HALF_PITCH);
  if (!proj) return { appeal: false, out: false };
  const wouldHit = hitsStumps(proj.x, proj.z, TUNING.lbwMargin);
  const appeal = hitsStumps(proj.x, proj.z, TUNING.lbwAppealMargin);
  const pitchedOutsideLeg = path.pitchAt !== null && path.pitchAt.x * legSign(bats) > STUMPS_HALF_WIDTH;
  const outsideOff = impactX * offSign(bats) > STUMPS_HALF_WIDTH;
  const out = wouldHit && !pitchedOutsideLeg && !(outsideOff && shotOffered);
  return { appeal, out };
}

/** Wide by the line of the format: one-day both sides; Tests the off side and only clearly down leg. */
export function isWide(x: number, bats: Hand, format: Format): boolean {
  if (format === 'oneDay') return abs(x) > WIDE_LINE_ONEDAY;
  return x * offSign(bats) > WIDE_LINE_TEST || x * legSign(bats) > TUNING.wideLegTest;
}

export interface PendingNoBall {
  reason: NoBallReason;
  tick: number;
}

/** No-balls that show up in the flight: a high full toss, or a ball over the head. */
export function flightNoBall(path: Path, spin: boolean): PendingNoBall | null {
  const c = crossingY(path, STRIKER_CREASE_Y);
  if (!c) return null;
  const bounced = path.pitchTick >= 0 && path.pitchTick <= c.tick;
  if (!bounced) {
    const limit = spin ? TUNING.highFullTossSpin : TUNING.highFullTossPace;
    return c.z > limit ? { reason: 'highFullToss', tick: c.tick } : null;
  }
  return c.z > TUNING.overHeadHeight ? { reason: 'overHead', tick: c.tick } : null;
}
