import { describe, expect, it } from 'vitest';
import { SIM_HZ } from '../../core';
import { createClockSync, eventTick, sceneToTicks, ticksDue, ticksToRealMs } from './timing';

describe('timestamp to tick conversion', () => {
  it('converts scene seconds to ticks at the game speed', () => {
    expect(sceneToTicks(1.5, 1.0, 1)).toBeCloseTo(0.5 * SIM_HZ, 9);
    expect(sceneToTicks(1.5, 1.0, 0.6)).toBeCloseTo(0.5 * 0.6 * SIM_HZ, 9);
    expect(sceneToTicks(2.0, 1.0, 0.5)).toBeCloseTo(0.5 * SIM_HZ, 9);
  });

  it('runs the same number of match ticks per real second regardless of frame rate', () => {
    for (const speed of [0.5, 0.6, 0.8, 1]) {
      const at60 = ticksDue(1 / 60 * 120, 0, speed); // two real seconds of 60 Hz steps
      const exact = Math.floor(2 * speed * SIM_HZ);
      expect(Math.abs(at60 - exact)).toBeLessThanOrEqual(1);
    }
  });

  it('never returns negative ticks before release', () => {
    expect(ticksDue(0.2, 0.5, 0.7)).toBe(0);
  });

  it('round-trips a press timestamp through a jittery frame clock', () => {
    // Steps run late by up to 12 ms in a random-looking but fixed pattern; one step runs on time.
    const sync = createClockSync(60);
    const lateness = [3, 9, 0, 12, 7, 5, 11, 2, 8, 6];
    for (let i = 0; i < 60; i++) sync.sample(i / 60, 1000 + (i / 60) * 1000 + lateness[i % lateness.length]!);
    // The exact alignment is wall = 1000 + scene * 1000.
    const pressScene = 0.5;
    const pressWall = 1000 + pressScene * 1000;
    expect(sync.wallToScene(pressWall)).toBeCloseTo(pressScene, 3);
    const release = 0.2;
    const tick = eventTick(pressWall, sync, release, 0.6, 0);
    expect(tick).toBe(Math.round((pressScene - release) * 0.6 * SIM_HZ));
  });

  it('gives the same tick for the same press at different frame rates', () => {
    const run = (hz: number): number => {
      const sync = createClockSync(90);
      const t0 = 5000;
      for (let i = 0; i < hz; i++) sync.sample(i / hz, t0 + (i / hz) * 1000);
      return eventTick(t0 + 700, sync, 0.25, 0.7, 0);
    };
    expect(run(60)).toBe(run(120));
    expect(run(60)).toBe(run(30));
  });

  it('falls back to the scene time when nothing has been sampled', () => {
    expect(eventTick(12345, createClockSync(), 1, 1, 1.25)).toBe(Math.round(0.25 * SIM_HZ));
  });

  it('converts tick error to real milliseconds, stretching for slow motion', () => {
    expect(ticksToRealMs(24, 1)).toBeCloseTo(100, 6);
    expect(ticksToRealMs(24, 0.5)).toBeCloseTo(200, 6);
  });
});
