/** All the art's tunable numbers live here. Lengths are rig units (a standing figure is 100 tall). */

export const TUNING = {
  /** Pixel rim tones: how far in from the silhouette (in px) the highlight and shade tones reach. */
  shade: {
    /** Gradient strength below which a pixel is plain base tone. */
    minGradient: 0.1,
    /** Cosine between the inward direction and the light needed for the tone. */
    litCos: 0.3,
    shadeCos: -0.3,
    hiWidthBelow70px: 1,
    hiWidthAbove: 2,
    loWidthBelow40px: 1,
    loWidthAbove: 2,
    /** How much the pixel behind an overlapping limb is darkened (the inner separating line). */
    innerLine: 0.5,
  },
  /** Smallest radius (px) a limb or prop may rasterise at, so thin parts never vanish. */
  minLimbPx: 0.8,
  /** Cache budget for characterFrame results. */
  cacheBytes: 48 * 1024 * 1024,
  /** Skin tone adjust for face shade etc. */
  body: {
    thigh: 23, shin: 21, ankle: 3.6,
    torso: 31, neckToHead: 12.4,
    upperArm: 19, foreArm: 17,
    headRx: 7.4, headRy: 8.7,
    batLen: 46, batHandle: 17, batBladeR: 3.9,
  },
  build: {
    slim: { girth: 0.88, height: 1 },
    average: { girth: 1, height: 1 },
    stocky: { girth: 1.14, height: 0.99 },
  },
  height: { short: 0.955, average: 1, tall: 1.04 },
} as const;
