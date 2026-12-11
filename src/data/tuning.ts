/** Tunable numbers for the data module. */
import type { BowlingStyle } from '../core';

export const TUNING = {
  /** Stock-ball speed bands in km/h per bowling style (inclusive). */
  speedRange: {
    fast: [140, 152],
    fastMedium: [130, 140],
    medium: [118, 130],
    offSpin: [78, 90],
    legSpin: [76, 88],
    leftArmOrthodox: [80, 91],
    leftArmWrist: [77, 89],
  } as Record<BowlingStyle, [number, number]>,
  /** A kit pair closer than this (see kitDistance) counts as a clash. */
  kitClashDistance: 34,
  /** Minimum shirt-to-shirt distance regardless of the weighted score. */
  kitShirtMin: 28,
} as const;
