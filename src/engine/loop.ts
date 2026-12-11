/** Fixed-step accumulator and the rAF loop around it. */
export const STEP_HZ = 60;
export const STEP_MS = 1000 / STEP_HZ;
/** Cap catch-up so a long stall (breakpoint, throttled tab) does not spiral. */
export const MAX_STEPS = 5;

export interface Stepper {
  /** Feed the real time since the last frame; returns steps to run and the render interpolation factor. */
  advance(frameMs: number): { steps: number; alpha: number };
  reset(): void;
}

export function createStepper(stepMs = STEP_MS, maxSteps = MAX_STEPS): Stepper {
  let acc = 0;
  // Tolerance stops a 60.0 Hz display jittering between 0 and 2 steps from float error.
  const eps = stepMs * 1e-4;
  return {
    advance(frameMs) {
      acc += Math.max(0, frameMs);
      let steps = 0;
      while (acc >= stepMs - eps && steps < maxSteps) { acc -= stepMs; steps++; }
      if (steps === maxSteps && acc >= stepMs) acc = 0; // drop the backlog
      return { steps, alpha: Math.min(1, Math.max(0, acc / stepMs)) };
    },
    reset() { acc = 0; },
  };
}

export interface LoopDeps {
  update(dtSeconds: number): void;
  render(alpha: number, frameMs: number): void;
  now(): number;
  raf(cb: (t: number) => void): number;
  caf(id: number): void;
  /** Subscribe to page visibility; returns unsubscribe. */
  onVisibility?(fn: (hidden: boolean) => void): () => void;
  onHidden?(hidden: boolean): void;
}

export interface Loop { start(): void; stop(): void; readonly running: boolean }

export function createLoop(d: LoopDeps): Loop {
  const stepper = createStepper();
  let id = 0;
  let last: number | null = null;
  let running = false;
  let paused = false;
  let unsub: (() => void) | undefined;

  const frame = (): void => {
    id = 0;
    if (!running || paused) return;
    const t = d.now();
    const dt = last === null ? 0 : t - last;
    last = t;
    const { steps, alpha } = stepper.advance(dt);
    for (let i = 0; i < steps; i++) d.update(STEP_MS / 1000);
    d.render(alpha, dt);
    id = d.raf(frame);
  };

  const schedule = (): void => { if (!id) id = d.raf(frame); };

  return {
    start() {
      if (running) return;
      running = true;
      last = null;
      stepper.reset();
      unsub = d.onVisibility?.((hidden) => {
        paused = hidden;
        d.onHidden?.(hidden);
        if (hidden) { if (id) { d.caf(id); id = 0; } } else { last = null; stepper.reset(); schedule(); }
      });
      schedule();
    },
    stop() {
      running = false;
      unsub?.();
      if (id) d.caf(id);
      id = 0;
    },
    get running() { return running; },
  };
}
