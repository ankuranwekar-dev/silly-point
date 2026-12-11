/** A ball loose in the field: the field sim's workhorse. Cheap, allocation-light, and always terminates. */
import { SIM_DT } from '../../core/constants';
import type { BallState, Ground } from '../../core/types';
import { stepFree, type Ball6 } from './flight';

/**
 * Advance a loose ball by `dt` seconds (any size; it is split into sim ticks):
 * gravity, drag, bounces on grass, then rolling to a stop. Returns a new state.
 */
export function stepFreeBall(ball: BallState, _ground: Ground, dt: number): BallState {
  const out: BallState = {
    pos: { ...ball.pos }, vel: { ...ball.vel }, spin: { ...ball.spin }, phase: ball.phase, bounces: ball.bounces,
  };
  if (ball.phase === 'dead' || dt <= 0) return out;
  const b: Ball6 = {
    x: ball.pos.x, y: ball.pos.y, z: ball.pos.z, vx: ball.vel.x, vy: ball.vel.y, vz: ball.vel.z,
    rolling: ball.phase === 'rolling',
  };
  const n = Math.max(1, Math.ceil(dt / SIM_DT - 1e-9));
  const h = dt / n;
  let bounces = ball.bounces;
  let stopped = false;
  for (let i = 0; i < n && !stopped; i++) {
    const ev = stepFree(b, h);
    if (ev === 'bounce') bounces++;
    else if (ev === 'stopped') stopped = true;
  }
  out.pos.x = b.x; out.pos.y = b.y; out.pos.z = b.z;
  out.vel.x = b.vx; out.vel.y = b.vy; out.vel.z = b.vz;
  out.bounces = bounces;
  out.phase = stopped ? 'dead' : b.rolling ? 'rolling' : bounces > 0 ? 'bounced' : ball.phase === 'flight' ? 'flight' : 'struck';
  return out;
}
