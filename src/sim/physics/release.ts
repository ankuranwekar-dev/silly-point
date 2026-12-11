/**
 * Everything decided at the moment of release: where the hand is, how fast the
 * ball goes, how the meter scatters it, whether the foot overstepped, and the
 * launch direction that makes the full model land the ball where it is aimed.
 */
import { isPace, legSign, offSign } from '../../core/constants';
import { abs, clamp, kphToMps, pow } from '../../core/dmath';
import type { Rng } from '../../core/rng';
import type { BallSetup, BowlingRatings, DeliveryPlan, Player, Variation, Vec2 } from '../../core/types';
import { ballFreshness } from './bounce';
import { solveLaunch, type FlightParams, type Launch } from './flight';
import {
  RELEASE_HEIGHT, SPIN_STOCK_DIP, TUNING, VARIATION_TUNING, WEATHER_SWING,
} from './tuning';

/** Part-timers with no bowling record bowl gentle medium pace. */
export const FALLBACK_BOWLING: BowlingRatings = {
  style: 'medium', arm: 'R', skill: 40, speedKph: 118, movement: 40, accuracy: 40, stamina: 50, variations: ['stock'],
};

export function bowlingOf(p: Player): BowlingRatings {
  return p.bowling ?? FALLBACK_BOWLING;
}

/** Half-width of the rhythm meter's sweet zone, in meter units (the meter spans -1..+1). */
export function sweetZone(bowler: Player, fatigue: number, variation: Variation): number {
  const bw = bowlingOf(bowler);
  const base = TUNING.sweetMin + (TUNING.sweetMax - TUNING.sweetMin) * clamp(bw.skill / 99, 0, 1);
  const tired = 1 - TUNING.sweetFatigueLoss * clamp(fatigue, 0, 1);
  return clamp(base * tired * VARIATION_TUNING[variation].sweet, 0.05, TUNING.sweetMax);
}

export interface ReleasePlan {
  speedKph: number;
  speed: number;
  x0: number; y0: number; z0: number;
  params: FlightParams;
  launch: Launch;
  /** Where the delivery was aimed after meter scatter. */
  aim: Vec2;
  /** Where the solved ball actually lands. */
  landing: Vec2;
  /** Distance between aim and landing (solver residual). */
  solveError: number;
  overstep: boolean;
  /** 0..1: how far outside the sweet zone the tap was. */
  excess: number;
}

export interface ReleaseOptions {
  /** Skip all scatter and the overstep roll, for tests and tools. */
  noScatter?: boolean;
}

export function releaseX(arm: 'R' | 'L', side: 'over' | 'round'): number {
  if (arm === 'R') return side === 'over' ? TUNING.releaseXRightOver : TUNING.releaseXRightRound;
  return side === 'over' ? TUNING.releaseXLeftOver : TUNING.releaseXLeftRound;
}

export function planRelease(setup: BallSetup, plan: DeliveryPlan, rng: Rng, opts: ReleaseOptions = {}): ReleasePlan {
  const bw = bowlingOf(setup.bowler);
  const vt = VARIATION_TUNING[plan.variation];
  const pace = isPace(bw.style);
  const cond = setup.conditions;

  // Meter quality.
  const sweet = sweetZone(setup.bowler, setup.bowlerFatigue, plan.variation);
  const e = clamp(plan.releaseError, -1, 1);
  const a = abs(e);
  const excess = a <= sweet ? 0 : clamp((a - sweet) / (1 - sweet), 0, 1);
  const zoneT = clamp(a / sweet, 0, 1);

  // Fixed draw order: the stream does not depend on any branch below.
  const scatterRng = rng.fork('scatter');
  const nx = scatterRng.normal();
  const ny = scatterRng.normal();
  const wideRoll = scatterRng.next();
  const overstepRoll = scatterRng.next();
  const driftRoll = rng.fork('drift').normal();

  // Speed, as a speed gun reads it at release.
  const speedKph = bw.speedKph * vt.speed
    * (1 - TUNING.fatigueSpeedLoss * clamp(setup.bowlerFatigue, 0, 1))
    * (1 - TUNING.meterSpeedLoss * excess);
  const speed = kphToMps(speedKph);

  const x0 = releaseX(bw.arm, plan.side);
  const y0 = TUNING.releaseY;
  const z0 = RELEASE_HEIGHT[bw.style];

  // Aim scatter.
  const accT = 1 - clamp(bw.accuracy / 99, 0, 1);
  let aimX = plan.target.x;
  let aimY = plan.target.y;
  let overstep = false;
  if (!opts.noScatter) {
    const accSd = (TUNING.scatterLineBase + TUNING.scatterLineAccuracy * pow(accT, TUNING.scatterAccuracyExp)) * vt.scatter;
    const zoneGain = 1 + (TUNING.scatterZoneEdgeGain - 1) * zoneT;
    const sdLine = accSd * zoneGain + TUNING.scatterExcessLine * excess;
    const sdLen = accSd * zoneGain * TUNING.scatterLengthFactor + TUNING.scatterExcessLength * excess;
    aimX += nx * sdLine;
    aimY += ny * sdLen;
    if (e < 0) {
      aimY += TUNING.earlyFullBias * excess;
      aimX += (wideRoll < 0.5 ? -1 : 1) * TUNING.earlyWideBias * excess;
    } else {
      aimY -= TUNING.lateShortBias * excess;
    }
    const lateExcess = e > 0 ? excess : 0;
    overstep = overstepRoll < TUNING.overstepBase + TUNING.overstepLateGain * lateExcess * lateExcess;
  }
  aimX = clamp(aimX, -TUNING.aimXMax, TUNING.aimXMax);
  aimY = clamp(aimY, TUNING.aimYMin, TUNING.aimYMax);

  // Late-flight sideways force: swing (towards off or leg of the striker) plus drift.
  const mov = clamp(bw.movement / 99, 0, 1);
  const moveF = TUNING.swingMovementFloor + (1 - TUNING.swingMovementFloor) * mov;
  const envF = WEATHER_SWING[cond.weather]
    * (cond.light === 'floodlights' ? TUNING.swingFloodlights : 1)
    * (cond.ball === 'white' ? TUNING.swingWhiteBall : 1);
  const swingDir = vt.swing === 'off' ? offSign(setup.striker.bats) : vt.swing === 'leg' ? legSign(setup.striker.bats) : 0;
  const swingDisp = swingDir * TUNING.swingDispFull * vt.swingGain * moveF * ballFreshness(cond.ballAgeOvers) * envF;
  const driftDisp = driftRoll * vt.drift * TUNING.swingDispFull * (0.5 + 0.5 * moveF);
  const tNom = (TUNING.swingRefY - y0) / (speed * 0.92);
  const latAmp = (12 * (swingDisp + driftDisp)) / (tNom * tNom);
  const dipAmp = !pace && plan.variation === 'stock' ? SPIN_STOCK_DIP : vt.dip;

  const params: FlightParams = { y0, refY: TUNING.swingRefY, latAmp, dipAmp };
  const sol = solveLaunch(params, x0, z0, speed, aimX, aimY);
  return {
    speedKph, speed, x0, y0, z0, params, launch: sol.launch,
    aim: { x: aimX, y: aimY }, landing: sol.landing, solveError: sol.error, overstep, excess,
  };
}
