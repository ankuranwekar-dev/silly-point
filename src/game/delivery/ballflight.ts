/**
 * What happens to a struck ball once it is handed to the field. The field view is a later task, so
 * for now the loose ball is simply flown out with the real free-ball physics and read for runs.
 * The same trace is what the delivery view draws as the ball leaving the frame.
 */
import type { BallState, Ground, Vec3 } from '../../core';
import { physics } from '../../sim/physics';

export interface FlightSample {
  /** Seconds since the ball was handed over. */
  t: number;
  pos: Vec3;
  /** Bounces so far. */
  bounces: number;
}

export interface FlightTrace {
  samples: FlightSample[];
  dt: number;
  /** Index of the first sample outside the boundary rope, or -1. */
  boundaryAt: number;
  /** Bounces at the moment it crossed the rope: 0 means it cleared the rope (a six). */
  bouncesAtBoundary: number;
  /** First bounce position, or null if it never bounced. */
  firstBounce: { x: number; y: number; index: number } | null;
  /** Where it stopped (or the last sample). */
  rest: Vec3;
}

export function insideBoundary(ground: Ground, x: number, y: number): boolean {
  const a = ground.boundary.square;
  const b = ground.boundary.straight;
  return (x * x) / (a * a) + (y * y) / (b * b) < 1;
}

export function traceBall(start: BallState, ground: Ground, maxSeconds: number, dt = 1 / 60): FlightTrace {
  let ball = start;
  const samples: FlightSample[] = [{ t: 0, pos: { ...ball.pos }, bounces: ball.bounces }];
  let boundaryAt = -1;
  let bouncesAtBoundary = 0;
  let firstBounce: FlightTrace['firstBounce'] = null;
  const startBounces = start.bounces;
  for (let t = dt; t <= maxSeconds + 1e-9; t += dt) {
    ball = physics.stepFreeBall(ball, ground, dt);
    samples.push({ t, pos: { ...ball.pos }, bounces: ball.bounces });
    if (boundaryAt < 0 && !insideBoundary(ground, ball.pos.x, ball.pos.y)) {
      boundaryAt = samples.length - 1;
      bouncesAtBoundary = ball.bounces;
    }
    if (!firstBounce && ball.bounces > startBounces) firstBounce = { x: ball.pos.x, y: ball.pos.y, index: samples.length - 1 };
    if (ball.phase === 'dead') break;
  }
  const last = samples[samples.length - 1]!;
  return { samples, dt, boundaryAt, bouncesAtBoundary, firstBounce, rest: { ...last.pos } };
}
