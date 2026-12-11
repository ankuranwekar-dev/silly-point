/** Plays one whole ball headlessly: for tests, tools and the Nets balance numbers. */
import type { BallSetup, DeliveryPlan, DeliveryResult, DeliveryRun, ShotInput } from '../../core';
import { physics } from '../../sim/physics';
import { traceBall } from './ballflight';
import type { FlightTrace } from './ballflight';
import { buildReport } from './outcome';
import type { BallReport } from './outcome';

export interface PlayedBall {
  run: DeliveryRun;
  result: DeliveryResult;
  trace: FlightTrace | null;
  report: BallReport;
}

export function playBall(setup: BallSetup, plan: DeliveryPlan, press: ShotInput | null, gameSpeed = 0.7): PlayedBall {
  const run = physics.createDelivery(setup, plan);
  if (press) run.shot(press);
  let guard = 0;
  while (!run.done && guard++ < 4000) run.step();
  const result = run.result!;
  const trace = result.state === 'inPlay' ? traceBall(result.ball, setup.ground, 8) : null;
  const report = buildReport({ result, press, arrivalTick: run.arrivalTick, setup, gameSpeed, trace });
  return { run, result, trace, report };
}
