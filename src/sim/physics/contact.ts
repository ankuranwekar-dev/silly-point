/**
 * Where bat meets ball. Pure functions of the shot, the ball at the contact point,
 * the timing error and the two players' ratings; the delivery feeds them in and
 * acts on the answer. Odds, speeds and angles all come from tuning.ts.
 */
import { HALF_PITCH, offSign, legSign } from '../../core/constants';
import { abs, clamp, cos, degToRad, hypot, lerp, sin, sqrt } from '../../core/dmath';
import type { Rng } from '../../core/rng';
import type { EdgeKind, Hand, ShotButton, ShotId, TimingGrade, Vec2, Vec3 } from '../../core/types';
import { LENGTH_INDEX, lengthBucket, type LengthBucket } from './shots';
import { SHOT_PROFILE, TUNING, type ShotProfile } from './tuning';

export function gradeOf(errS: number, perfectS: number, goodS: number): TimingGrade {
  const e = abs(errS);
  if (e <= perfectS) return 'perfect';
  if (e <= goodS) return 'good';
  if (e <= goodS * TUNING.gradeOuterFactor) return errS < 0 ? 'early' : 'late';
  return errS < 0 ? 'veryEarly' : 'veryLate';
}

/** 1 for a perfectly timed shot, falling through the grades to near nothing. */
export function timingQuality(e: number, perfectS: number, goodS: number): number {
  if (e <= perfectS) return lerp(1, TUNING.tqPerfectEdge, perfectS > 0 ? e / perfectS : 0);
  if (e <= goodS) return lerp(TUNING.tqPerfectEdge, TUNING.tqGoodEdge, (e - perfectS) / (goodS - perfectS));
  const outer = goodS * TUNING.gradeOuterFactor;
  if (e <= outer) return lerp(TUNING.tqGoodEdge, TUNING.tqOuterEdge, (e - goodS) / (outer - goodS));
  // Past the outer window: a sliver that fades to nothing.
  return TUNING.tqBeyond * clamp(1 - (e - outer) / outer, 0, 1);
}

function fit(v: number, lo: number, hi: number, soft: number): number {
  const d = v < lo ? lo - v : v > hi ? v - hi : 0;
  return clamp(1 - d / soft, 0, 1);
}

/** How well this shot suits this ball, 0..1: line, length and height. */
export function suitability(prof: ShotProfile, lineOff: number, bucket: LengthBucket, z: number): number {
  const line = fit(lineOff, prof.lineLo, prof.lineHi, prof.lineSoft);
  const len = prof.len[LENGTH_INDEX[bucket]];
  const height = fit(z, prof.zLo, prof.zHi, prof.zSoft);
  return line * len * height;
}

export interface ContactInput {
  shot: ShotId;
  button: ShotButton;
  foot: 'front' | 'back';
  /** Contact tick minus the tick the ball crosses the plane, in seconds; positive = late. */
  errS: number;
  perfectS: number;
  goodS: number;
  /** Ball position and velocity at the moment of contact. */
  pos: Vec3;
  vel: Vec3;
  /** Where the ball pitched (y). */
  pitchY: number;
  /** How far the ball moved off its extrapolated line since the batter committed (m). */
  lateDev: number;
  bats: Hand;
  power: number;
  /** vsPace or vsSpin as appropriate. */
  batterRating: number;
  bowlerSkill: number;
}

interface Common {
  grade: TimingGrade;
  /** Overall contact quality 0..~1.2 behind the odds, for tests and tuning. */
  quality: number;
  suit: number;
}

export type ContactResult =
  | (Common & { kind: 'miss' })
  | (Common & { kind: 'clean'; vel: Vec3; middled: boolean })
  | (Common & {
    kind: 'edge'; edge: EdgeKind; vel: Vec3;
    /** Ball flies off to fielders: hand it over at once. */
    immediate: boolean;
    /** An inside edge that dribbles on to the pad. */
    onPad: boolean;
  });

/** Unit ground direction for a heading phi (degrees from straight, positive towards leg). */
export function headingVector(bats: Hand, phiDeg: number): Vec2 {
  const r = degToRad(phiDeg);
  return { x: legSign(bats) * sin(r), y: -cos(r) };
}

function wrap180(d: number): number {
  let v = d;
  while (v > 180) v -= 360;
  while (v < -180) v += 360;
  return v;
}

/** Probabilities of clean / edge / miss for a quality m. Exposed for the contact table and tests. */
export function odds(m: number, button: ShotButton): { clean: number; edge: number; miss: number } {
  const clean = clamp((m - TUNING.cleanLow) / (TUNING.cleanHigh - TUNING.cleanLow), 0, TUNING.cleanCap);
  const rem = 1 - clean;
  const edgeShare = clamp(TUNING.edgeBase + TUNING.edgeSlope * m, 0.05, TUNING.edgeMax);
  let missShare = 1 - edgeShare;
  if (button === 'defend') missShare *= TUNING.defendMissScale;
  const edge = rem * (edgeShare / (edgeShare + missShare));
  return { clean, edge, miss: rem - edge };
}

function pickEdge(
  prof: ShotProfile, button: ShotButton, lineOff: number, bucket: LengthBucket, z: number, u: number, rng: Rng,
): EdgeKind {
  const late = u > 0 ? u : 0;
  const early = u < 0 ? -u : 0;
  const offside = prof.side !== 'leg';
  const loft = button === 'loft';
  const defend = button === 'defend';
  let thin = offside ? 0.3 + 0.7 * late + (lineOff > 0.3 ? 0.35 : 0) : 0.2 + 0.4 * late;
  let thick = offside ? 0.25 + 0.5 * early + (lineOff > 0.2 ? 0.2 : 0) : 0.15 + 0.2 * early;
  let inside = (lineOff < 0.3 ? 0.35 + (prof.cross ? 0.3 : 0) + 0.4 * early : 0.05) + (offside ? 0 : 0.25);
  let top = (prof.cross ? 0.5 : 0.1) + (loft ? 0.9 : 0) + (z > 1.0 ? 0.25 : 0);
  let bottom = (z < 0.4 ? 0.6 : 0.08) + (bucket === 'full' || bucket === 'fullToss' ? 0.2 : 0);
  if (defend) {
    thin *= 0.8; thick *= 0.2; top *= 0.15; bottom *= 0.5;
  }
  if (loft) { thin *= 0.6; inside *= 0.5; }
  inside = Math.max(inside, 0);
  return rng.weighted<EdgeKind>(['thin', 'thick', 'inside', 'top', 'bottom'], [thin, thick, inside, top, bottom]);
}

export function resolveContact(inp: ContactInput, rng: Rng): ContactResult {
  const prof = SHOT_PROFILE[inp.shot];
  const grade = gradeOf(inp.errS, inp.perfectS, inp.goodS);
  const tq = timingQuality(abs(inp.errS), inp.perfectS, inp.goodS);
  const lineOff = inp.pos.x * offSign(inp.bats);
  const bucket = lengthBucket(inp.pitchY);
  const suit = suitability(prof, lineOff, bucket, inp.pos.z);
  const lateF = clamp(inp.lateDev / TUNING.lateMovementRef, 0, 1);
  const skill = clamp(1 + TUNING.skillGain * (inp.batterRating - inp.bowlerSkill) / 99, 0.6, 1.3);
  let m = tq * (TUNING.suitFloor + (1 - TUNING.suitFloor) * suit) * (1 - TUNING.lateMovementMax * lateF) * skill;
  if (inp.button === 'loft') m *= TUNING.loftQualityScale;
  if (inp.button === 'defend') m += TUNING.defendBonus;
  m = clamp(m, 0, 1.3);
  const common: Common = { grade, quality: m, suit };

  const p = odds(m, inp.button);
  const roll = rng.next();
  if (roll >= p.clean + p.edge) return { kind: 'miss', ...common };

  const u = clamp(inp.errS / inp.goodS, -TUNING.gradeOuterFactor, TUNING.gradeOuterFactor);
  const inSpeed = sqrt(inp.vel.x * inp.vel.x + inp.vel.y * inp.vel.y + inp.vel.z * inp.vel.z);

  if (roll < p.clean) {
    return { kind: 'clean', ...common, vel: cleanVelocity(inp, prof, tq, suit, lineOff, u, rng), middled: tq >= 0.9 && suit >= 0.6 };
  }

  const edge = pickEdge(prof, inp.button, lineOff, bucket, inp.pos.z, u, rng);
  return { kind: 'edge', ...common, edge, ...edgeVelocity(edge, inp, prof, inSpeed, lineOff, rng) };
}

function cleanVelocity(
  inp: ContactInput, prof: ShotProfile, tq: number, suit: number, lineOff: number, u: number, rng: Rng,
): Vec3 {
  let speed: number;
  let angleDeg: number;
  let phi: number;

  if (inp.button === 'defend') {
    speed = rng.float(TUNING.defendSpeedMin, TUNING.defendSpeedMax) * (0.6 + 0.4 * tq);
    angleDeg = rng.float(TUNING.defendAngleMin, TUNING.defendAngleMax);
    // Dropped near the feet, drifting to the side the ball was coming from.
    phi = clamp(-lineOff * 40, -25, 25) + rng.normal(0, 12);
  } else {
    const f = clamp(
      TUNING.speedBase + TUNING.speedPower * clamp(inp.power / 99, 0, 1) + TUNING.speedTiming * tq
        + rng.normal(0, TUNING.speedNoise),
      0.05, 1,
    ) * (TUNING.suitSpeedFloor + (1 - TUNING.suitSpeedFloor) * suit);
    const early = u < 0 ? -u : 0;
    if (inp.button === 'loft') {
      speed = lerp(TUNING.loftSpeedMin, TUNING.loftSpeedMax, f) * (0.8 + 0.2 * prof.power);
      angleDeg = clamp(prof.loftAngle + rng.normal(0, TUNING.launchNoiseLoft) + TUNING.earlyLoftDeg * early,
        TUNING.loftAngleMin, TUNING.loftAngleMax);
    } else {
      speed = lerp(TUNING.groundSpeedMin, TUNING.groundSpeedMax, f) * prof.power;
      angleDeg = clamp(prof.groundAngle + rng.normal(0, TUNING.launchNoiseGround), 0, TUNING.groundAngleMax);
    }
    phi = prof.phi;
    // Early is dragged round to leg and squarer; late goes finer and to the off side.
    if (u < 0) phi += early * TUNING.earlyDragDeg;
    else {
      phi -= u * TUNING.lateOffDeg;
      if (abs(phi) > 40) phi += (phi < 0 ? -1 : 1) * u * TUNING.lateFineDeg;
    }
    phi += -TUNING.lineDirDeg * (lineOff - (prof.lineLo + prof.lineHi) / 2);
    phi += rng.normal(0, TUNING.dirNoiseDeg * (0.6 + 0.8 * (1 - tq)));
  }
  const d = headingVector(inp.bats, wrap180(phi));
  const a = degToRad(angleDeg);
  const h = cos(a) * speed;
  return { x: d.x * h, y: d.y * h, z: sin(a) * speed };
}

function edgeVelocity(
  edge: EdgeKind, inp: ContactInput, prof: ShotProfile, inSpeed: number, lineOff: number, rng: Rng,
): { vel: Vec3; immediate: boolean; onPad: boolean } {
  const side = prof.side === 'leg' ? 1 : -1; // heading sign: positive phi is leg side
  const base = inSpeed * rng.float(TUNING.edgeKeepMin, TUNING.edgeKeepMax);
  const up = rng.float(TUNING.edgeUpMin, TUNING.edgeUpMax);
  const toward = (phi: number, speed: number, vz: number): Vec3 => {
    const d = headingVector(inp.bats, wrap180(phi));
    return { x: d.x * speed, y: d.y * speed, z: vz };
  };
  // Aim along the ground at the stumps (for inside edges and played-on bottom edges).
  const onStumps = (speed: number, vz: number): Vec3 => {
    const tx = rng.float(-0.09, 0.09) - inp.pos.x;
    const ty = HALF_PITCH - inp.pos.y;
    const n = hypot(tx, ty);
    return { x: (tx / n) * speed, y: (ty / n) * speed, z: vz };
  };

  switch (edge) {
    case 'thin':
      return { vel: toward(side * rng.float(148, 172), base * rng.float(0.6, 1), up), immediate: true, onPad: false };
    case 'thick':
      return { vel: toward(side * rng.float(92, 125), base * rng.float(0.7, 1.2), up), immediate: true, onPad: false };
    case 'top': {
      const sgn = prof.side === 'straight' ? (rng.chance(0.5) ? 1 : -1) : side;
      const phi = prof.side === 'straight' ? sgn * rng.float(140, 175) : sgn * Math.min(175, abs(prof.phi) + rng.float(40, 75));
      const speed = rng.float(TUNING.topSpeedMin, TUNING.topSpeedMax);
      const ang = degToRad(rng.float(TUNING.topAngleMin, TUNING.topAngleMax));
      return { vel: toward(phi, cos(ang) * speed, sin(ang) * speed), immediate: true, onPad: false };
    }
    case 'inside': {
      const r = rng.next();
      const straight = lineOff > -0.25 && lineOff < 0.25;
      if (straight && r < TUNING.insideOnStumps) {
        return { vel: onStumps(rng.float(6, 14), rng.float(0, 1.4)), immediate: false, onPad: false };
      }
      if (r < TUNING.insideOnStumps + TUNING.insideOnPad) {
        return { vel: toward(rng.float(60, 160), rng.float(2, 5), rng.float(1, 3)), immediate: false, onPad: true };
      }
      return { vel: toward(rng.float(125, 170), base * rng.float(0.8, 1.3), rng.float(0.4, 2.2)), immediate: false, onPad: false };
    }
    case 'bottom': {
      const straight = lineOff > -0.3 && lineOff < 0.3;
      if (straight && rng.chance(TUNING.bottomOnStumps)) {
        return { vel: onStumps(rng.float(4, 9), 0), immediate: false, onPad: false };
      }
      return { vel: toward(prof.phi + rng.normal(0, 25), base * 0.7, -1), immediate: false, onPad: false };
    }
  }
}
