import type { GameContext } from './context';
import type { InputState } from './input';
import { NO_INPUT } from './input';
import type { Renderer } from './renderer';
import type { TouchLayout } from './touchgeom';
import type { TransitionArg } from './transitions';
import { drawTransition, normaliseTransition } from './transitions';

export interface Scene {
  name?: string;
  touchLayout?: TouchLayout;
  /** Draw the scene underneath as well (pause menus, dialogs). */
  overlay?: boolean;
  enter(ctx: GameContext): void;
  exit(): void;
  /** Called when a scene above this one is popped. */
  resume?(): void;
  update(dt: number, input: InputState): void;
  render(r: Renderer, alpha: number): void;
}

type Op = { kind: 'push'; scene: Scene } | { kind: 'pop' } | { kind: 'replace'; scene: Scene };

interface Active {
  op: Op;
  spec: ReturnType<typeof normaliseTransition>;
  elapsed: number;
  applied: boolean;
}

export interface SceneManager {
  push(scene: Scene, t?: TransitionArg): void;
  pop(t?: TransitionArg): void;
  replace(scene: Scene, t?: TransitionArg): void;
  top(): Scene | undefined;
  readonly depth: number;
  readonly transitioning: boolean;
  update(dtSeconds: number, input: InputState): void;
  render(r: Renderer, alpha: number): void;
}

export function createSceneManager(
  getCtx: () => GameContext,
  onTopChanged: (s: Scene | undefined) => void = () => {},
): SceneManager {
  const stack: Scene[] = [];
  const queue: Array<{ op: Op; t: TransitionArg }> = [];
  let active: Active | null = null;

  const apply = (op: Op): void => {
    if (op.kind === 'push') {
      stack.push(op.scene);
      op.scene.enter(getCtx());
    } else if (op.kind === 'pop') {
      stack.pop()?.exit();
      stack[stack.length - 1]?.resume?.();
    } else {
      stack.pop()?.exit();
      stack.push(op.scene);
      op.scene.enter(getCtx());
    }
    onTopChanged(stack[stack.length - 1]);
  };

  const start = (op: Op, t: TransitionArg): void => {
    const spec = normaliseTransition(t);
    if (spec.kind === 'cut') { apply(op); return; }
    active = { op, spec, elapsed: 0, applied: false };
  };

  const request = (op: Op, t: TransitionArg): void => {
    if (active) queue.push({ op, t });
    else start(op, t);
  };

  const drain = (): void => {
    while (!active && queue.length > 0) {
      const n = queue.shift()!;
      start(n.op, n.t);
    }
  };

  return {
    push: (scene, t) => request({ kind: 'push', scene }, t),
    pop: (t) => request({ kind: 'pop' }, t),
    replace: (scene, t) => request({ kind: 'replace', scene }, t),
    top: () => stack[stack.length - 1],
    get depth() { return stack.length; },
    get transitioning() { return active !== null; },
    update(dt, input) {
      drain();
      if (active) {
        const a = active;
        a.elapsed += dt * 1000;
        const half = a.spec.ms / 2;
        if (!a.applied && a.elapsed >= half) { a.applied = true; apply(a.op); }
        if (a.elapsed >= a.spec.ms) { active = null; drain(); }
        stack[stack.length - 1]?.update(dt, NO_INPUT);
        return;
      }
      stack[stack.length - 1]?.update(dt, input);
    },
    render(r, alpha) {
      let from = stack.length - 1;
      while (from > 0 && stack[from]!.overlay) from--;
      for (let i = Math.max(0, from); i < stack.length; i++) stack[i]!.render(r, alpha);
      if (active) {
        const a = active;
        const half = a.spec.ms / 2;
        if (a.elapsed < half) drawTransition(r, a.spec.kind, 'out', a.elapsed / half, a.spec.colour);
        else drawTransition(r, a.spec.kind, 'in', (a.elapsed - half) / half, a.spec.colour);
      }
    },
  };
}
