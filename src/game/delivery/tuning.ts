/**
 * Every feel number for the delivery view lives here. Objects are mutable on purpose:
 * `registerDeliveryTunables` hands the important ones to the `?debug` panel so they can be
 * changed live during a playtest. Nothing in here touches the simulation.
 */
import type { BowlingStyle } from '../../core';
import type { Debug } from '../../engine';

/**
 * Camera. A long lens from a high stand behind the bowler's arm: the real TV geometry gives the
 * sprite sizes the art wants (batter ~48 px, bowler 64-96 px) without any fudging. World metres,
 * the ball frame of src/core/types.ts: +y towards the batter, +x screen right, +z up.
 */
export const CAM = {
  /** Camera position behind the bowler's end (negative y). */
  y: -57.6,
  /** Camera height above the pitch. Higher = more of the pitch's length shows as depth. */
  height: 8.5,
  /** Focal length in screen pixels. Higher = tighter lens, flatter perspective. */
  focal: 1692,
  /** The ground point (world y) that lands on `aimScreenY`; sets the downward tilt. */
  aimY: 0,
  aimScreenY: 148,
};

/** Sprite zoom: characters are pre-drawn at stepped sizes and swapped by distance. */
export const SPRITES = {
  /** Sprite heights are rounded to a multiple of this, which gives the stepped 90s zoom. */
  step: 4,
  minHeight: 20,
  maxHeight: 112,
  batterM: 1.8,
  paceBowlerM: 1.85,
  spinBowlerM: 1.76,
  umpireM: 1.78,
  /** Crouched figures: the art's `heightPx` is the crouched height for these roles. */
  keeperM: 1.12,
  slipM: 1.2,
  /** The real ball is 7 cm: far too small to see, so it is drawn this many times larger. */
  ballBoost: 3,
  ballMinPx: 2,
  ballMaxPx: 6,
  stumpsMinPx: 8,
};

/** Positions of the people standing around the pitch, metres. */
export const STAGE = {
  batterX: 0.42,
  batterY: 9.25,
  umpireX: -1.9,
  umpireY: -11.4,
  nonStrikerX: 1.95,
  nonStrikerY: -9.7,
  /** Slips relative to the keeper (x measured towards the off side), for a keeper standing back. */
  slips: [{ off: 1.25, dy: -0.7 }, { off: 2.45, dy: -1.0 }] as const,
};

/** Backdrop: sightscreen, hoardings and crowd are a flat strip, not projected. */
export const BACKDROP = {
  /** Screen row where the grass meets the boundary hoardings. */
  groundTop: 56,
  boardH: 11,
  crowdRows: 4,
  stripeLen: 5,
  /** Fraction by which every second mowing stripe is darkened. */
  stripeDark: 0.09,
};

/** Timing of one ball's presentation, real seconds unless noted. */
export const FLOW = {
  /** Pause with the bowler at the top of the run before he sets off. */
  readySeconds: 0.9,
  /** Run-up length is RUNUP_SECONDS[style] times this. */
  runupScale: 0.9,
  /** Run-up distance in metres behind the bowler's crease. */
  runupMetres: { fast: 4.8, fastMedium: 4.6, medium: 4.4, offSpin: 3.6, legSpin: 3.8, leftArmOrthodox: 3.6, leftArmWrist: 3.8 } as Record<BowlingStyle, number>,
  /** Speed of everything before the ball is bowled, relative to real time (game speed only slows the ball and what follows). */
  preReleaseSpeed: 1,
  /** Run-up and stride animations speed up or slow with this (1 = the art's own fps). */
  animSpeed: 1,
  /** How long the umpire signal and caption sit before the ball is over. */
  signalSeconds: 2.4,
  /** Ball-leaves-the-frame cap, then the result card. */
  hitFlightSeconds: 1.4,
  cardSeconds: 1.6,
  /** A little hold after a dismissal so the stumps animation and reaction are seen. */
  wicketHoldSeconds: 0.7,
  /** Speed-gun box stays this long after release. */
  speedGunSeconds: 3.2,
  /** Landing marker flash on First-Class. */
  markerFlashSeconds: 0.9,
  /** Skip with A is ignored for this long after the result appears, so a late shot press cannot skip it. */
  skipLockSeconds: 0.35,
};

/** Bowling controls. */
export const BOWL = {
  /** Time (match seconds) from the needle's far edge to the front-foot landing: the whole meter spans twice this. */
  meterSpanSeconds: 0.62,
  /** Marker speed, metres per second of D-pad hold. */
  markerSpeedLine: 1.4,
  markerSpeedLength: 3.4,
  markerX: 1.35,
  markerYMin: 0.2,
  markerYMax: 9.3,
  defaultMarker: { x: -0.2, y: 5.0 },
};

/** Ball and shadow. */
export const BALL_VIS = {
  /** Ball trail length, in samples. 0 turns the trail off. */
  trail: 5,
  /** After a ball is struck, how long the visual flight is followed (seconds of match time) at most. */
  flightCap: 7,
};

/** The CPU. */
export const CPU = {
  /** Spread of the CPU batter's press time, as a fraction of the good window, per unit cpuBatError. */
  batTimingSpread: 0.55,
  /** How often the CPU leaves a wide one. */
  leaveWideChance: 0.85,
  /** Chance the CPU picks loft, scaled by the batter's aggression. */
  loftBase: 0.12,
};

/** Hand the interesting numbers to the debug panel. A no-op without `?debug`. */
export function registerDeliveryTunables(debug: Debug): void {
  const reg = <T extends object>(
    group: string, name: string, obj: T, key: { [K in keyof T]: T[K] extends number ? K : never }[keyof T], min: number, max: number, step: number,
  ): void => {
    const o = obj as Record<keyof T, number>;
    debug.registerTunable(group, name, () => o[key], (v) => { o[key] = v; }, { min, max, step });
  };
  reg('camera', 'camY', CAM, 'y', -90, -20, 0.5);
  reg('camera', 'height', CAM, 'height', 3, 20, 0.25);
  reg('camera', 'focal', CAM, 'focal', 700, 3200, 10);
  reg('camera', 'aimScreenY', CAM, 'aimScreenY', 90, 200, 1);
  reg('sprites', 'step', SPRITES, 'step', 1, 8, 1);
  reg('sprites', 'ballBoost', SPRITES, 'ballBoost', 1, 5, 0.1);
  reg('flow', 'readySeconds', FLOW, 'readySeconds', 0, 3, 0.1);
  reg('flow', 'runupScale', FLOW, 'runupScale', 0.3, 1.5, 0.02);
  reg('flow', 'signalSeconds', FLOW, 'signalSeconds', 0.3, 4, 0.1);
  reg('flow', 'cardSeconds', FLOW, 'cardSeconds', 0.3, 4, 0.1);
  reg('flow', 'preReleaseSpeed', FLOW, 'preReleaseSpeed', 0.4, 1.5, 0.05);
  reg('bowl', 'meterSpan', BOWL, 'meterSpanSeconds', 0.25, 1.5, 0.01);
  reg('bowl', 'markerSpeedLen', BOWL, 'markerSpeedLength', 1, 8, 0.1);
  reg('bowl', 'markerSpeedLine', BOWL, 'markerSpeedLine', 0.5, 4, 0.1);
  reg('cpu', 'batSpread', CPU, 'batTimingSpread', 0.1, 1.5, 0.05);
  reg('cpu', 'loftBase', CPU, 'loftBase', 0, 0.6, 0.02);
}
