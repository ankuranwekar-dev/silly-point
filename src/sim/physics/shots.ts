/**
 * The shot table: (direction, button, length, pace or spin) -> a shot and its
 * animation. Directions arrive in screen terms and are converted to off / leg
 * with the striker's hand here, so left-handers just work.
 */
import { legSign, offSign } from '../../core/constants';
import type { BatterAnim, Dir8, Hand, ShotButton, ShotId } from '../../core/types';
import { SHOT_PROFILE, TUNING } from './tuning';

export const SHOT_ANIM: Record<ShotId, BatterAnim> = {
  leave: 'leave',
  blockFront: 'blockFront',
  blockBack: 'blockBack',
  straightDrive: 'driveStraight',
  coverDrive: 'driveCover',
  onDrive: 'driveOn',
  squareDrive: 'driveCover',
  backFootPunch: 'punchBack',
  backFootDrive: 'punchBack',
  squareCut: 'cut',
  lateCut: 'lateCut',
  upperCut: 'upperCut',
  dab: 'lateCut',
  pull: 'pull',
  hook: 'hook',
  flick: 'flick',
  glance: 'glance',
  sweep: 'sweep',
  reverseSweep: 'reverseSweep',
  slogSweep: 'slogSweep',
  loftedStraight: 'loftStraight',
  loftedCover: 'loftOff',
  loftedOn: 'loftLeg',
  slog: 'loftLeg',
  ramp: 'ramp',
};

export type LengthBucket = 'short' | 'good' | 'full' | 'fullToss';
export const LENGTH_INDEX: Record<LengthBucket, 0 | 1 | 2 | 3> = { short: 0, good: 1, full: 2, fullToss: 3 };

/** Bucket by where the ball pitches (y). A ball pitching past the contact zone is a full toss. */
export function lengthBucket(pitchY: number): LengthBucket {
  if (pitchY < TUNING.goodFrom) return 'short';
  if (pitchY < TUNING.fullFrom) return 'good';
  if (pitchY < TUNING.fullTossFrom) return 'full';
  return 'fullToss';
}

export type Sector =
  | 'straight' | 'cover' | 'point' | 'thirdMan' | 'fine' | 'fineLeg' | 'squareLeg' | 'midWicket' | 'neutral';

const DIR_XY: Record<Exclude<Dir8, null>, [number, number]> = {
  N: [0, 1], NE: [1, 1], E: [1, 0], SE: [1, -1], S: [0, -1], SW: [-1, -1], W: [-1, 0], NW: [-1, 1],
};

/** Screen direction to off / leg sector for this batter. */
export function sectorOf(dir: Dir8, bats: Hand): Sector {
  if (dir === null) return 'neutral';
  const [dx, dy] = DIR_XY[dir];
  const leg = dx * legSign(bats); // +1 towards leg, -1 towards off
  if (dy === 1) return leg === 0 ? 'straight' : leg > 0 ? 'midWicket' : 'cover';
  if (dy === 0) return leg > 0 ? 'squareLeg' : 'point';
  return leg === 0 ? 'fine' : leg > 0 ? 'fineLeg' : 'thirdMan';
}

/** With no direction held the batter plays the ball where it is bowled. */
function sectorFromLine(lineOff: number, bucket: LengthBucket): Sector {
  if (lineOff > 0.75 && bucket === 'short') return 'point';
  if (lineOff > 0.12) return 'cover';
  if (lineOff < -0.55 && bucket === 'short') return 'squareLeg';
  if (lineOff < -0.12) return 'midWicket';
  return 'straight';
}

export interface ShotContext {
  bats: Hand;
  /** Where the ball pitches (y); a ball that never bounces before the batter is Infinity. */
  pitchY: number;
  /** The ball's x as it reaches the striker's crease (ball frame). */
  lineX: number;
  /** Ball height there, to tell a pull from a hook. */
  heightZ: number;
  /** Bowler is a spinner. */
  spin: boolean;
}

export interface ChosenShot {
  shot: ShotId;
  anim: BatterAnim;
  foot: 'front' | 'back';
  bucket: LengthBucket;
}

export function footFor(shot: ShotId, pitchY: number): 'front' | 'back' {
  if (pitchY > TUNING.footFrontAbove) return 'front';
  if (pitchY < TUNING.footBackBelow) return 'back';
  return SHOT_PROFILE[shot].foot ?? 'front';
}

export function chooseShot(input: { dir: Dir8; button: ShotButton }, ctx: ShotContext): ChosenShot {
  const bucket = lengthBucket(ctx.pitchY);
  const lineOff = ctx.lineX * offSign(ctx.bats);
  const sector = input.dir === null ? sectorFromLine(lineOff, bucket) : sectorOf(input.dir, ctx.bats);
  const short = bucket === 'short';
  const full = bucket === 'full' || bucket === 'fullToss';
  const spin = ctx.spin;
  let shot: ShotId;

  if (input.button === 'defend') {
    shot = short ? 'blockBack' : 'blockFront';
  } else if (input.button === 'ground') {
    switch (sector) {
      case 'straight': shot = short ? 'backFootPunch' : 'straightDrive'; break;
      case 'neutral': // unreachable: neutral is resolved from the line above
      case 'cover': shot = short ? 'backFootDrive' : 'coverDrive'; break;
      case 'point': shot = short ? 'squareCut' : 'squareDrive'; break;
      case 'thirdMan': shot = short ? 'lateCut' : spin && full ? 'reverseSweep' : 'dab'; break;
      case 'fine': shot = lineOff > 0 ? (short ? 'lateCut' : 'dab') : 'glance'; break;
      case 'fineLeg': shot = spin && full ? 'sweep' : 'glance'; break;
      case 'squareLeg': shot = short ? 'pull' : 'flick'; break;
      case 'midWicket': shot = short ? 'pull' : 'onDrive'; break;
    }
  } else {
    switch (sector) {
      case 'straight': shot = 'loftedStraight'; break;
      case 'neutral':
      case 'cover': shot = 'loftedCover'; break;
      case 'point': shot = short ? 'upperCut' : 'loftedCover'; break;
      case 'thirdMan': shot = spin ? 'reverseSweep' : 'ramp'; break;
      case 'fine': shot = 'slog'; break;
      case 'fineLeg': shot = spin ? 'slogSweep' : 'hook'; break;
      case 'squareLeg': shot = spin ? 'slogSweep' : short ? 'hook' : bucket === 'good' ? 'pull' : 'slog'; break;
      case 'midWicket': shot = spin ? 'slog' : short ? 'pull' : 'loftedOn'; break;
    }
  }

  // A pull to a ball that rises above the chest is a hook.
  if (shot === 'pull' && ctx.heightZ > 1.35) shot = 'hook';

  return { shot, anim: SHOT_ANIM[shot], foot: footFor(shot, ctx.pitchY), bucket };
}
