/**
 * Shared constants. Owned by the orchestrator. Builders: do not edit.
 * Tunable gameplay coefficients do NOT live here; they belong in each module's
 * own tuning file (e.g. src/sim/physics/tuning.ts).
 */
import type {
  Action, BowlingStyle, Difficulty, Hand, MatchRules, Settings, TestLength, Variation,
} from './types';

// ─── Simulation clock ─────────────────────────────────────────────────────────
export const SIM_HZ = 240;
export const SIM_DT = 1 / SIM_HZ;

// ─── Screen ───────────────────────────────────────────────────────────────────
export const SCREEN_W = 384;
export const SCREEN_H = 216;

// ─── Ground geometry (metres) ─────────────────────────────────────────────────
export const PITCH_LENGTH = 20.12;           // stumps to stumps
export const HALF_PITCH = PITCH_LENGTH / 2;  // 10.06
export const PITCH_WIDTH = 3.05;
export const POPPING_CREASE = 1.22;          // in front of the stumps
export const RETURN_CREASE_HALF = 1.32;      // from the middle stump line
/** One-day wide guideline, from the middle stump line. */
export const WIDE_LINE_ONEDAY = 0.89;
/** Test matches: wide only if out of the batter's reach, approximated by this line. */
export const WIDE_LINE_TEST = 1.2;
export const STUMPS_HEIGHT = 0.711;
export const STUMPS_HALF_WIDTH = 0.1143;
export const BALL_RADIUS = 0.036;
export const INNER_CIRCLE_RADIUS = 27.43;    // 30 yards
export const GRAVITY = 9.81;

/** Striker's popping crease y, and bowler's popping crease y (front-foot no-ball line). */
export const STRIKER_CREASE_Y = HALF_PITCH - POPPING_CREASE;
export const BOWLER_CREASE_Y = -HALF_PITCH + POPPING_CREASE;

/** -1 if the striker's off side is -x (right-hander), +1 for a left-hander. */
export function offSign(bats: Hand): -1 | 1 {
  return bats === 'R' ? -1 : 1;
}
export function legSign(bats: Hand): -1 | 1 {
  return bats === 'R' ? 1 : -1;
}

// ─── Players ──────────────────────────────────────────────────────────────────
export const SQUAD_SIZE = 16;
export const XI_SIZE = 11;

export const PACE_STYLES: readonly BowlingStyle[] = ['fast', 'fastMedium', 'medium'];
export const SPIN_STYLES: readonly BowlingStyle[] = ['offSpin', 'legSpin', 'leftArmOrthodox', 'leftArmWrist'];
export function isPace(style: BowlingStyle): boolean {
  return PACE_STYLES.includes(style);
}

/** Which arm each spin style uses. Pace styles may be either arm. */
export const SPIN_ARM: Partial<Record<BowlingStyle, Hand>> = {
  offSpin: 'R', legSpin: 'R', leftArmOrthodox: 'L', leftArmWrist: 'L',
};

export const VARIATIONS_BY_STYLE: Record<BowlingStyle, readonly Variation[]> = {
  fast: ['stock', 'outswing', 'inswing', 'offCutter', 'legCutter', 'slower', 'effort'],
  fastMedium: ['stock', 'outswing', 'inswing', 'offCutter', 'legCutter', 'slower', 'effort'],
  medium: ['stock', 'outswing', 'inswing', 'offCutter', 'legCutter', 'slower'],
  offSpin: ['stock', 'armBall', 'topSpinner', 'flighted', 'quicker'],
  legSpin: ['stock', 'googly', 'topSpinner', 'slider'],
  leftArmOrthodox: ['stock', 'armBall', 'flighted', 'quicker'],
  leftArmWrist: ['stock', 'googly', 'topSpinner'],
};

/** Name shown in the bowling UI. */
export function variationLabel(style: BowlingStyle, v: Variation): string {
  if (v === 'stock') {
    switch (style) {
      case 'offSpin': return 'Off-break';
      case 'legSpin': return 'Leg-break';
      case 'leftArmOrthodox': return 'Left-arm spin';
      case 'leftArmWrist': return 'Wrist spin';
      default: return 'Seamer';
    }
  }
  if (v === 'googly' && style === 'leftArmWrist') return "Wrong'un";
  const labels: Record<Exclude<Variation, 'stock'>, string> = {
    outswing: 'Outswinger', inswing: 'Inswinger', offCutter: 'Off-cutter', legCutter: 'Leg-cutter',
    slower: 'Slower ball', effort: 'Effort ball', armBall: 'Arm ball', topSpinner: 'Top-spinner',
    flighted: 'Flighted', quicker: 'Quicker one', googly: 'Googly', slider: 'Slider',
  };
  return labels[v];
}

export const STYLE_LABEL: Record<BowlingStyle, string> = {
  fast: 'Fast', fastMedium: 'Fast-medium', medium: 'Medium',
  offSpin: 'Off-spin', legSpin: 'Leg-spin', leftArmOrthodox: 'Left-arm orthodox', leftArmWrist: 'Left-arm wrist spin',
};

/** Run-up length (seconds of match time, from start of run to release) for presentation. */
export const RUNUP_SECONDS: Record<BowlingStyle, number> = {
  fast: 2.4, fastMedium: 2.1, medium: 1.8, offSpin: 1.0, legSpin: 1.1, leftArmOrthodox: 1.0, leftArmWrist: 1.1,
};

// ─── Difficulty ───────────────────────────────────────────────────────────────
export interface DifficultySpec {
  label: string;
  /** Shot timing half-windows in REAL milliseconds; multiply by game speed for match time. */
  timingGoodMs: number;
  timingPerfectMs: number;
  defaultGameSpeed: number;
  /** Landing marker for the CPU's deliveries when the human bats. */
  landingMarker: 'shown' | 'flash' | 'hidden';
  runIndicator: boolean;
  /** 0..1, how cunning CPU bowling and captaincy are. */
  cpuCraft: number;
  /** Multiplier on CPU batting error (higher = more mistakes). */
  cpuBatError: number;
  /** Added to the human side's catch probability. */
  humanCatchBonus: number;
}

export const DIFFICULTY: Record<Difficulty, DifficultySpec> = {
  club: {
    label: 'Club', timingGoodMs: 110, timingPerfectMs: 45, defaultGameSpeed: 0.6,
    landingMarker: 'shown', runIndicator: true, cpuCraft: 0.25, cpuBatError: 1.6, humanCatchBonus: 0.15,
  },
  firstClass: {
    label: 'First-Class', timingGoodMs: 80, timingPerfectMs: 30, defaultGameSpeed: 0.7,
    landingMarker: 'flash', runIndicator: true, cpuCraft: 0.6, cpuBatError: 1.0, humanCatchBonus: 0.05,
  },
  international: {
    label: 'International', timingGoodMs: 55, timingPerfectMs: 20, defaultGameSpeed: 0.8,
    landingMarker: 'hidden', runIndicator: false, cpuCraft: 0.95, cpuBatError: 0.7, humanCatchBonus: 0,
  },
};

// ─── Formats ──────────────────────────────────────────────────────────────────
export const ONE_DAY_OVER_OPTIONS = [5, 10, 20, 50] as const;
export const DEFAULT_ONE_DAY_OVERS = 10;

export const TEST_FULL: TestLength = { days: 5, oversPerDay: 90, followOnMargin: 200, newBallOvers: 80 };
export const TEST_COMPACT: TestLength = { days: 5, oversPerDay: 30, followOnMargin: 100, newBallOvers: 40 };

export function defaultRules(format: 'oneDay' | 'test', overs: number | null): MatchRules {
  if (format === 'test') {
    return { freeHit: false, fieldingRestrictions: false, superOver: false, maxOversPerBowler: null };
  }
  const o = overs ?? DEFAULT_ONE_DAY_OVERS;
  return { freeHit: true, fieldingRestrictions: true, superOver: false, maxOversPerBowler: Math.max(1, Math.ceil(o / 5)) };
}

// ─── Settings ─────────────────────────────────────────────────────────────────
export const DEFAULT_KEYS: Record<Action, string[]> = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  a: ['KeyZ', 'Enter'],
  b: ['KeyX'],
  c: ['KeyC'],
  run: ['Space'],
  back: ['KeyV', 'Backspace'],
  pause: ['Escape', 'KeyP'],
  replay: ['KeyR'],
};

export const DEFAULT_SETTINGS: Settings = {
  version: 1,
  volume: { master: 0.8, music: 0.6, sfx: 0.8, crowd: 0.7 },
  difficulty: 'firstClass',
  gameSpeed: DIFFICULTY.firstClass.defaultGameSpeed,
  inputLagMs: 0,
  crt: true,
  commentary: 'captions',
  touchControls: 'auto',
  haptics: true,
  keys: DEFAULT_KEYS,
};

/** localStorage keys. Bump the suffix when a schema changes incompatibly. */
export const STORAGE_KEYS = {
  settings: 'sp.settings.v1',
  match: 'sp.match.v1',
  worldCup: 'sp.worldcup.v1',
  records: 'sp.records.v1',
} as const;
