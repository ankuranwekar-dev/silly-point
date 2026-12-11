/**
 * Turning input event timestamps into match ticks.
 *
 * The engine steps scenes at a fixed 60 Hz, but a key or touch event carries its own
 * `performance.now()`-based timestamp that is finer than a frame. To use it we need to know
 * what scene time that wall-clock moment corresponds to. Each update step runs at or after
 * its ideal wall time, so over a short window the smallest (wall - scene) offset is the one
 * with no lateness in it: that is the alignment we use. Then
 *     tick = (sceneTimeOfEvent - sceneTimeOfRelease) * gameSpeed * SIM_HZ
 * which does not depend on the frame rate at all.
 */
import { SIM_HZ } from '../../core';

export interface ClockSync {
  /** Call once per update with the scene clock (seconds) and `performance.now()` (ms). */
  sample(sceneSec: number, wallMs: number): void;
  /** Forget everything (after a pause the wall clock has jumped). */
  reset(): void;
  /** Scene time in seconds of a wall-clock timestamp. Null before the first sample. */
  wallToScene(wallMs: number): number | null;
  readonly samples: number;
}

export function createClockSync(window = 90): ClockSync {
  const ring: number[] = [];
  let next = 0;
  let min = Infinity;
  const recompute = (): void => { min = ring.length ? Math.min(...ring) : Infinity; };
  return {
    sample(sceneSec, wallMs) {
      const off = wallMs - sceneSec * 1000;
      if (ring.length < window) ring.push(off);
      else ring[next] = off;
      next = (next + 1) % window;
      if (off < min) min = off;
      else if (ring.length === window) recompute();
    },
    reset() { ring.length = 0; next = 0; min = Infinity; },
    wallToScene(wallMs) { return Number.isFinite(min) ? (wallMs - min) / 1000 : null; },
    get samples() { return ring.length; },
  };
}

/** Match ticks (fractional) since release at scene time `sceneSec`. */
export function sceneToTicks(sceneSec: number, releaseSceneSec: number, gameSpeed: number): number {
  return (sceneSec - releaseSceneSec) * gameSpeed * SIM_HZ;
}

/** Whole ticks the sim should have run by `sceneSec`. Never negative. */
export function ticksDue(sceneSec: number, releaseSceneSec: number, gameSpeed: number): number {
  return Math.max(0, Math.floor(sceneToTicks(sceneSec, releaseSceneSec, gameSpeed) + 1e-9));
}

/** The tick a button press counts as, from its event timestamp. Rounded to the nearest tick. */
export function eventTick(
  eventWallMs: number, sync: ClockSync, releaseSceneSec: number, gameSpeed: number, fallbackSceneSec: number,
): number {
  const scene = sync.wallToScene(eventWallMs) ?? fallbackSceneSec;
  return Math.round(sceneToTicks(scene, releaseSceneSec, gameSpeed));
}

/** Match-time ticks of timing error to the real milliseconds the player felt (slow motion stretches them). */
export function ticksToRealMs(ticks: number, gameSpeed: number): number {
  return (ticks / SIM_HZ / gameSpeed) * 1000;
}
