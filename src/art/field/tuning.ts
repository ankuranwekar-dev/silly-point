/** Tunable numbers for the overhead (field view) art. Lengths are px unless a name says metres. */
export const FIELD_TUNING = {
  canvasW: 22, canvasH: 18, anchorX: 11, anchorY: 15,
  shade: 0.3, lite: 0.25, shadowAlpha: 110,
  batLen: 5,
  ball: {
    /** Ball diameter in px: grows from `minPx` on the ground to `maxPx` at `fullHeightM`. */
    minPx: 2, maxPx: 3, fullHeightM: 8,
    /** Pixels the ball floats above its shadow per metre of height (the camera is not exactly overhead). */
    liftPxPerM: 1.4,
    shadowAlpha: [130, 70] as const,
  },
  ground: {
    ropeM: 0.7,
    stripeM: 6,
    circleRadiusM: 27.43,
    dashM: 2.2,
    pitchLenM: 20.12, pitchWidM: 3.05, creaseFromStumpsM: 1.22, creaseHalfM: 1.83,
    crowdBandM: 9, boardBandM: 1.1, marginM: 6,
    sightscreen: { widthM: 11, depthM: 1.6, gapM: 0.8 },
  },
} as const;
