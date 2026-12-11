/** What the pitch does to the ball when it lands: bounce height, skid, seam, turn, cutters. */
import { BALL_RADIUS, isPace } from '../../core/constants';
import { clamp } from '../../core/dmath';
import type { Rng } from '../../core/rng';
import type { BallConditions, BowlingRatings, BowlingStyle, Variation } from '../../core/types';
import { bounceOff, type Ball6, type Bouncers } from './flight';
import { PITCH_TUNING, TUNING, VARIATION_TUNING } from './tuning';

/** Which way a spinner's stock ball turns, fixed by the action: +1 towards +x, -1 towards -x. */
export function stockTurnDirection(style: BowlingStyle): number {
  switch (style) {
    case 'offSpin': case 'leftArmWrist': return 1;
    case 'legSpin': case 'leftArmOrthodox': return -1;
    default: return 0;
  }
}

/** Sideways direction of the turn off the pitch for a variation (0 = straight on). */
export function turnDirection(style: BowlingStyle, variation: Variation): number {
  const stock = stockTurnDirection(style);
  switch (variation) {
    case 'googly': return -stock;
    case 'armBall': case 'slider': return 0;
    default: return stock; // stock, topSpinner, flighted, quicker
  }
}

/** Cutters move off the pitch the same way whoever bowls them: off-cutter +x, leg-cutter -x. */
export function cutterDirection(variation: Variation): number {
  return variation === 'offCutter' ? 1 : variation === 'legCutter' ? -1 : 0;
}

/** Swing-age factor 0..1: how much of the new ball's life is left. */
export function ballFreshness(overs: number): number {
  if (overs <= TUNING.swingAgeFullOvers) return 1;
  if (overs >= TUNING.swingAgeEndOvers) return TUNING.swingAgeFloor;
  const t = (overs - TUNING.swingAgeFullOvers) / (TUNING.swingAgeEndOvers - TUNING.swingAgeFullOvers);
  return 1 - (1 - TUNING.swingAgeFloor) * t;
}

export function makeBouncers(
  bowling: BowlingRatings, variation: Variation, cond: BallConditions, rng: Rng,
): Bouncers {
  const pt = PITCH_TUNING[cond.pitch];
  const vt = VARIATION_TUNING[variation];
  const pace = isPace(bowling.style);
  const mov = clamp(bowling.movement / 99, 0, 1);
  const fresh = ballFreshness(cond.ballAgeOvers);
  const wear = clamp(cond.wear, 0, 1);

  const seamAmt = (TUNING.seamNewBallFloor + (1 - TUNING.seamNewBallFloor) * fresh)
    * (TUNING.seamMovementFloor + (1 - TUNING.seamMovementFloor) * mov)
    * (pace ? 1 : TUNING.seamSpinFraction);
  const turnSpeed = pace ? 0
    : turnDirection(bowling.style, variation) * TUNING.turnBase
      * (TUNING.turnMovementFloor + (1 - TUNING.turnMovementFloor) * mov)
      * pt.dryness * (TUNING.turnWearFloor + TUNING.turnWearGain * wear) * vt.turn;
  const cutterSpeed = pace
    ? cutterDirection(variation) * TUNING.cutterBase * (0.4 + 0.6 * mov) * pt.cutterGain
    : 0;
  const restitution = pt.restitution - TUNING.wearRestitutionLoss * pt.wearBounceLoss * wear + vt.bounceAdd;
  const skid = clamp(pt.skid * vt.skid, 0.4, 0.97);

  return {
    first(b: Ball6): void {
      // Fixed draw order so the stream is the same however the branches fall.
      const noiseE = rng.normal(0, pt.restitutionSd);
      const seam = rng.normal(0, pt.seamSd * seamAmt);
      const kick = rng.normal(0, pt.kickSd);
      bounceOff(b, clamp(restitution + noiseE, 0.3, 0.8), skid);
      b.vx += seam + kick + turnSpeed + cutterSpeed;
    },
    later(b: Ball6): void {
      // Second and later bounces: plain pitch bounce, no kicks; on grass beyond the strip.
      if (b.y > TUNING.pitchStripEndY) {
        bounceOff(b, TUNING.grassRestitution, TUNING.grassSkid);
      } else {
        bounceOff(b, clamp(restitution, 0.3, 0.8), skid);
      }
      if (b.z < BALL_RADIUS) b.z = BALL_RADIUS;
    },
  };
}
