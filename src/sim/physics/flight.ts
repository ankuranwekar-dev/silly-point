/**
 * Ball integration shared by the release solver, the pre-contact path and the
 * loose ball. One integrator everywhere means the solver lands exactly where the
 * live delivery lands.
 */
import { BALL_RADIUS, GRAVITY, SIM_DT } from '../../core/constants';
import { atan2, clamp, cos, sin, sqrt } from '../../core/dmath';
import type { Vec2 } from '../../core/types';
import { TUNING } from './tuning';

export interface Ball6 {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  /** On the ground and rolling (vz = 0, z = BALL_RADIUS). */
  rolling: boolean;
}

/** In-air forces the bowler adds on top of gravity and drag. */
export interface FlightParams {
  /** Release y, and the y at which the late-flight envelope reaches 1. */
  y0: number;
  refY: number;
  /** Sideways acceleration (m/s^2) at full envelope: swing plus drift, signed. */
  latAmp: number;
  /** Downward acceleration (m/s^2) at full envelope: dip. */
  dipAmp: number;
}

/** Late-flight envelope: 0 at release, growing with the square of progress, 1 at refY. */
export function envelope(p: FlightParams, y: number): number {
  const s = (y - p.y0) / (p.refY - p.y0);
  const c = s < 0 ? 0 : s > 1 ? 1 : s;
  return c * c;
}

/**
 * One semi-implicit Euler step. If the ball reaches the ground this step, the
 * ball is left AT the landing point with its pre-impact velocity and the fraction
 * of the step used (0..1) is returned; otherwise -1.
 */
export function stepBall(b: Ball6, dt: number, extraAx: number, extraAz: number): number {
  const speed = sqrt(b.vx * b.vx + b.vy * b.vy + b.vz * b.vz);
  const kd = TUNING.dragK * speed;
  const nvx = b.vx + (-kd * b.vx + extraAx) * dt;
  const nvy = b.vy + (-kd * b.vy) * dt;
  const nvz = b.vz + (-GRAVITY - kd * b.vz + extraAz) * dt;
  const nz = b.z + nvz * dt;
  if (nz < BALL_RADIUS && nvz < 0) {
    const span = b.z - nz;
    const f = span > 1e-12 ? clamp((b.z - BALL_RADIUS) / span, 0, 1) : 0;
    b.x += nvx * dt * f;
    b.y += nvy * dt * f;
    b.z = BALL_RADIUS;
    b.vx = nvx; b.vy = nvy; b.vz = nvz;
    return f;
  }
  b.x += nvx * dt;
  b.y += nvy * dt;
  b.z = nz;
  b.vx = nvx; b.vy = nvy; b.vz = nvz;
  return -1;
}

/** Carry a freshly bounced ball through the rest of the step it landed in. */
export function finishStep(b: Ball6, dt: number, f: number): void {
  if (b.rolling) return;
  const rem = (1 - f) * dt;
  b.x += b.vx * rem;
  b.y += b.vy * rem;
  b.z += b.vz * rem;
  b.vz -= GRAVITY * rem;
}

/** Bounce off a surface: vertical restitution `e`, horizontal speed kept `skid`. Switches to rolling when spent. */
export function bounceOff(b: Ball6, e: number, skid: number): void {
  b.vz = -b.vz * e;
  b.vx *= skid;
  b.vy *= skid;
  if (b.vz < TUNING.restSpeed) {
    b.vz = 0;
    b.z = BALL_RADIUS;
    b.rolling = true;
  }
}

/** Roll on the ground for dt. Returns true when the ball has stopped. */
export function rollStep(b: Ball6, dt: number): boolean {
  const speed = sqrt(b.vx * b.vx + b.vy * b.vy);
  if (speed < TUNING.stopSpeed) {
    b.vx = 0; b.vy = 0;
    return true;
  }
  const decel = TUNING.rollDecel + TUNING.dragK * TUNING.rollDragShare * speed * speed;
  const ns = speed - decel * dt;
  if (ns < TUNING.stopSpeed) {
    // Stops during this step; travel half the remaining distance.
    const travel = speed * speed / (2 * decel);
    b.x += (b.vx / speed) * travel;
    b.y += (b.vy / speed) * travel;
    b.vx = 0; b.vy = 0;
    return true;
  }
  const scale = ns / speed;
  const mid = (speed + ns) * 0.5 / speed;
  b.x += b.vx * mid * dt;
  b.y += b.vy * mid * dt;
  b.vx *= scale;
  b.vy *= scale;
  b.z = BALL_RADIUS;
  b.vz = 0;
  return false;
}

export type FreeEvent = 'none' | 'bounce' | 'stopped';

/** One tick of a ball loose on grass: gravity, drag, bounces, rolling. */
export function stepFree(b: Ball6, dt: number): FreeEvent {
  if (b.rolling) return rollStep(b, dt) ? 'stopped' : 'none';
  const f = stepBall(b, dt, 0, 0);
  if (f < 0) return 'none';
  bounceOff(b, TUNING.grassRestitution, TUNING.grassSkid);
  finishStep(b, dt, f);
  return 'bounce';
}

// ─── Aim solver ──────────────────────────────────────────────────────────────

export interface Launch { vx: number; vy: number; vz: number }

function launchVelocity(speed: number, az: number, el: number): Launch {
  const ce = cos(el);
  return { vx: speed * ce * sin(az), vy: speed * ce * cos(az), vz: speed * sin(el) };
}

/** Where a ball released with this direction first reaches the ground. */
export function landingOf(p: FlightParams, x0: number, z0: number, speed: number, az: number, el: number): Vec2 {
  const v = launchVelocity(speed, az, el);
  const b: Ball6 = { x: x0, y: p.y0, z: z0, vx: v.vx, vy: v.vy, vz: v.vz, rolling: false };
  for (let k = 0; k < 900; k++) {
    const e = envelope(p, b.y);
    const f = stepBall(b, SIM_DT, p.latAmp * e, -p.dipAmp * e);
    if (f >= 0) return { x: b.x, y: b.y };
  }
  return { x: b.x, y: b.y };
}

export interface Solution {
  launch: Launch;
  /** Where the solved ball lands, and how far that is from the target. */
  landing: Vec2;
  error: number;
}

/**
 * Shooting method: find the launch angles (azimuth, elevation) at a fixed speed
 * so the full model lands the ball on (tx, ty). Newton with a finite-difference
 * Jacobian and a fixed iteration count, so the result is deterministic.
 */
export function solveLaunch(p: FlightParams, x0: number, z0: number, speed: number, tx: number, ty: number): Solution {
  const dist = ty - p.y0;
  let az = atan2(tx - x0, dist);
  // Flat-trajectory estimate of the elevation; Newton does the rest.
  let el = clamp(GRAVITY * dist / (2 * speed * speed) - z0 / dist, -0.6, 0.6);
  const h = 1e-4;
  let landing = landingOf(p, x0, z0, speed, az, el);
  for (let i = 0; i < 8; i++) {
    const ex = landing.x - tx;
    const ey = landing.y - ty;
    if (ex * ex + ey * ey < 1e-10) break;
    const lEl = landingOf(p, x0, z0, speed, az, el + h);
    const lAz = landingOf(p, x0, z0, speed, az + h, el);
    const a = (lAz.x - landing.x) / h; // dx/daz
    const b = (lEl.x - landing.x) / h; // dx/del
    const c = (lAz.y - landing.y) / h; // dy/daz
    const d = (lEl.y - landing.y) / h; // dy/del
    const det = a * d - b * c;
    if (Math.abs(det) < 1e-9) break;
    const dAz = clamp((-ex * d + ey * b) / det, -0.05, 0.05);
    const dEl = clamp((-ey * a + ex * c) / det, -0.05, 0.05);
    az += dAz;
    el += dEl;
    landing = landingOf(p, x0, z0, speed, az, el);
  }
  const ex = landing.x - tx;
  const ey = landing.y - ty;
  return { launch: launchVelocity(speed, az, el), landing, error: sqrt(ex * ex + ey * ey) };
}

// ─── The natural path ────────────────────────────────────────────────────────

export const STRIDE = 8;
export const PX = 0, PY = 1, PZ = 2, PVX = 3, PVY = 4, PVZ = 5, PBOUNCES = 6, PROLL = 7;

/** Every tick's state of the delivery if nobody touches the ball. */
export interface Path {
  /** Number of samples; tick k is sample k. */
  n: number;
  data: Float64Array;
  /** Tick of the first bounce (-1 if it never bounced) and where. */
  pitchTick: number;
  pitchAt: Vec2 | null;
}

export interface Bouncers {
  /** The first bounce of the delivery, on the pitch, with seam / spin / cutter. */
  first(b: Ball6): void;
  /** Later bounces. */
  later(b: Ball6): void;
}

export function buildPath(
  start: Ball6, p: FlightParams, bounce: Bouncers, endY: number, maxTicks: number,
): Path {
  const cap = Math.min(maxTicks, 900);
  const data = new Float64Array((cap + 1) * STRIDE);
  const b: Ball6 = { ...start };
  let bounces = 0;
  let pitchTick = -1;
  let pitchAt: Vec2 | null = null;
  const push = (k: number): void => {
    const o = k * STRIDE;
    data[o + PX] = b.x; data[o + PY] = b.y; data[o + PZ] = b.z;
    data[o + PVX] = b.vx; data[o + PVY] = b.vy; data[o + PVZ] = b.vz;
    data[o + PBOUNCES] = bounces; data[o + PROLL] = b.rolling ? 1 : 0;
  };
  push(0);
  let n = 1;
  for (let k = 1; k <= cap; k++) {
    if (b.rolling) {
      rollStep(b, SIM_DT);
    } else {
      const air = bounces === 0;
      const e = air ? envelope(p, b.y) : 0;
      const f = stepBall(b, SIM_DT, air ? p.latAmp * e : 0, air ? -p.dipAmp * e : 0);
      if (f >= 0) {
        bounces++;
        if (bounces === 1) {
          pitchTick = k;
          pitchAt = { x: b.x, y: b.y };
          bounce.first(b);
        } else {
          bounce.later(b);
        }
        finishStep(b, SIM_DT, f);
      }
    }
    push(k);
    n = k + 1;
    if (b.y >= endY) break;
  }
  return { n, data, pitchTick, pitchAt };
}

export interface Crossing {
  /** Fractional tick at which y reached the target. */
  t: number;
  /** First integer tick at or after the crossing. */
  tick: number;
  x: number; z: number; vx: number; vy: number; vz: number;
}

/** First time the path's y reaches `y`, interpolated. Null if it never does. */
export function crossingY(path: Path, y: number): Crossing | null {
  const d = path.data;
  for (let k = 1; k < path.n; k++) {
    const y1 = d[k * STRIDE + PY]!;
    if (y1 >= y) {
      const o0 = (k - 1) * STRIDE;
      const o1 = k * STRIDE;
      const y0 = d[o0 + PY]!;
      const f = y1 > y0 ? clamp((y - y0) / (y1 - y0), 0, 1) : 1;
      const lerp = (i: number): number => d[o0 + i]! + (d[o1 + i]! - d[o0 + i]!) * f;
      return { t: k - 1 + f, tick: k, x: lerp(PX), z: lerp(PZ), vx: lerp(PVX), vy: lerp(PVY), vz: lerp(PVZ) };
    }
  }
  return null;
}
