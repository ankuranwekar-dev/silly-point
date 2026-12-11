import { describe, expect, it } from 'vitest';
import { createLoop, createStepper, STEP_MS } from './loop';

describe('fixed step', () => {
  it('runs the right number of updates over a second at 60 Hz', () => {
    const s = createStepper();
    let n = 0;
    for (let i = 0; i < 60; i++) n += s.advance(1000 / 60).steps;
    expect(n).toBe(60);
  });
  it('runs ~60 updates a second on a 144 Hz display, never more than 1 per frame', () => {
    const s = createStepper();
    let n = 0;
    for (let i = 0; i < 144; i++) {
      const r = s.advance(1000 / 144);
      expect(r.steps).toBeLessThanOrEqual(1);
      n += r.steps;
    }
    expect(n).toBeGreaterThanOrEqual(59);
    expect(n).toBeLessThanOrEqual(60);
  });
  it('catches up on a slow frame, with alpha in [0,1)', () => {
    const s = createStepper();
    const r = s.advance(STEP_MS * 3 + 4);
    expect(r.steps).toBe(3);
    expect(r.alpha).toBeCloseTo(4 / STEP_MS, 5);
  });
  it('caps catch-up and drops the backlog', () => {
    const s = createStepper();
    expect(s.advance(5000).steps).toBe(5);
    expect(s.advance(0).steps).toBe(0);
  });
  it('ignores negative deltas', () => {
    expect(createStepper().advance(-10).steps).toBe(0);
  });
});

describe('loop with fake clock', () => {
  it('drives update and render, and pauses while hidden', () => {
    let now = 0;
    let cb: ((t: number) => void) | null = null;
    let visFn: ((h: boolean) => void) | null = null;
    let updates = 0;
    let renders = 0;
    const loop = createLoop({
      update: () => { updates++; },
      render: () => { renders++; },
      now: () => now,
      raf: (f) => { cb = f; return 1; },
      caf: () => { cb = null; },
      onVisibility: (f) => { visFn = f; return () => {}; },
    });
    const tick = (ms: number): void => { now += ms; const f = cb; cb = null; f?.(now); };
    loop.start();
    tick(0);
    for (let i = 0; i < 30; i++) tick(1000 / 60);
    expect(updates).toBe(30);
    visFn!(true);
    expect(cb).toBeNull();
    now += 60000; // tab hidden for a minute
    visFn!(false);
    tick(1000 / 60); // first frame after return only resets the clock
    tick(1000 / 60);
    expect(updates).toBe(31);
    expect(renders).toBeGreaterThan(30);
    loop.stop();
  });
});
