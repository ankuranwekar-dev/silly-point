/** Multi-touch controller: maps pointer ids onto the D-pad and buttons. Pure logic, DOM-free. */
import type { Action } from '../core/types';
import type { InputSystem } from './input';
import type { TouchGeometry } from './touchgeom';
import { dirActions, dpadDir, hitTest } from './touchgeom';

type Binding = { kind: 'dpad'; actions: Action[] } | { kind: 'button'; action: Action };

export interface TouchController {
  down(id: number, x: number, y: number, timeStamp: number): boolean;
  move(id: number, x: number, y: number, timeStamp: number): void;
  up(id: number, timeStamp: number): void;
  /** Geometry changed (resize or layout swap): drop everything so nothing sticks. */
  reset(timeStamp: number): void;
  /** Actions currently held by touch, for drawing. */
  isActionDown(a: Action): boolean;
  activePointers(): number;
}

export function createTouchController(input: InputSystem, getGeom: () => TouchGeometry): TouchController {
  const bindings = new Map<number, Binding>();

  const src = (id: number): string => `t:${id}`;

  const release = (id: number, b: Binding, ts: number): void => {
    if (b.kind === 'button') input.setSource(b.action, src(id), false, ts, 'touch');
    else for (const a of b.actions) input.setSource(a, src(id), false, ts, 'touch');
  };

  const bindDpad = (id: number, x: number, y: number, ts: number): void => {
    const g = getGeom().dpad;
    if (!g) return;
    const next = dirActions(dpadDir(x - g.cx, y - g.cy, g.r));
    const prev = bindings.get(id);
    const prevActions = prev?.kind === 'dpad' ? prev.actions : [];
    // Release before press so a swing from N to E reads as a clean change.
    for (const a of prevActions) if (!next.includes(a)) input.setSource(a, src(id), false, ts, 'touch');
    for (const a of next) if (!prevActions.includes(a)) input.setSource(a, src(id), true, ts, 'touch');
    bindings.set(id, { kind: 'dpad', actions: next });
  };

  return {
    down(id, x, y, ts) {
      const hit = hitTest(getGeom(), x, y);
      if (!hit) return false;
      if (hit.kind === 'dpad') bindDpad(id, x, y, ts);
      else {
        input.setSource(hit.action, src(id), true, ts, 'touch');
        bindings.set(id, { kind: 'button', action: hit.action });
      }
      return true;
    },
    move(id, x, y, ts) {
      const b = bindings.get(id);
      if (!b) return;
      if (b.kind === 'dpad') { bindDpad(id, x, y, ts); return; }
      const hit = hitTest(getGeom(), x, y);
      if (hit?.kind === 'button' && hit.action === b.action) return;
      release(id, b, ts);
      bindings.delete(id);
      if (hit?.kind === 'button') {
        input.setSource(hit.action, src(id), true, ts, 'touch');
        bindings.set(id, { kind: 'button', action: hit.action });
      }
    },
    up(id, ts) {
      const b = bindings.get(id);
      if (!b) return;
      release(id, b, ts);
      bindings.delete(id);
    },
    reset(ts) {
      for (const [id, b] of bindings) release(id, b, ts);
      bindings.clear();
    },
    isActionDown(a) {
      for (const b of bindings.values()) {
        if (b.kind === 'button' ? b.action === a : b.actions.includes(a)) return true;
      }
      return false;
    },
    activePointers: () => bindings.size,
  };
}
