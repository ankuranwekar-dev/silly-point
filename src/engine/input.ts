/**
 * Device-independent input state. Devices (keyboard, touch, gamepad) call `setSource`;
 * the loop calls `advance()` once before each fixed update so that `pressed`/`released`
 * are true for exactly one update.
 */
import type { Action, Dir8 } from '../core/types';
import { arrowsToDir } from './touchgeom';

export interface ActionEvent { action: Action; down: boolean; timeMs: number }
export type InputDevice = 'keyboard' | 'touch' | 'gamepad';

export interface InputState {
  held(a: Action): boolean;
  pressed(a: Action): boolean;
  released(a: Action): boolean;
  dir(): Dir8;
  /** Ordered press/release events since the previous update. */
  events(): readonly ActionEvent[];
  readonly device: InputDevice;
}

export const ALL_ACTIONS: readonly Action[] = [
  'up', 'down', 'left', 'right', 'a', 'b', 'c', 'run', 'back', 'pause', 'replay',
];

/** Input that never has anything pressed; handed to scenes during transitions. */
export const NO_INPUT: InputState = {
  held: () => false, pressed: () => false, released: () => false, dir: () => null, events: () => [], device: 'keyboard',
};

export interface InputSystem extends InputState {
  /** Mark `source` (e.g. 'k:KeyZ', 't:3') as holding/releasing `action`. timeMs is already lag-corrected by the caller via `lagMs`. */
  setSource(action: Action, source: string, down: boolean, timestampMs: number, device: InputDevice): void;
  /** Release everything (window blur, tab hidden). */
  releaseAll(timestampMs: number): void;
  /** Snapshot pending changes into the view the next update sees. */
  advance(): void;
  /** Called for every raw event as it happens (debug overlay, first-gesture). */
  onEvent(fn: (e: ActionEvent) => void): () => void;
}

export function createInput(getLagMs: () => number = () => 0): InputSystem {
  const sources = new Map<Action, Set<string>>();
  let pendingPressed = new Set<Action>();
  let pendingReleased = new Set<Action>();
  let pendingEvents: ActionEvent[] = [];
  let curPressed = new Set<Action>();
  let curReleased = new Set<Action>();
  let curEvents: ActionEvent[] = [];
  let device: InputDevice = 'keyboard';
  const listeners = new Set<(e: ActionEvent) => void>();

  const isHeld = (a: Action): boolean => (sources.get(a)?.size ?? 0) > 0;

  const emit = (action: Action, down: boolean, timestampMs: number): void => {
    const ev: ActionEvent = { action, down, timeMs: timestampMs - getLagMs() };
    pendingEvents.push(ev);
    (down ? pendingPressed : pendingReleased).add(action);
    for (const fn of listeners) fn(ev);
  };

  return {
    held: isHeld,
    pressed: (a) => curPressed.has(a),
    released: (a) => curReleased.has(a),
    dir: () => arrowsToDir(isHeld('up'), isHeld('down'), isHeld('left'), isHeld('right')),
    events: () => curEvents,
    get device() { return device; },
    setSource(action, source, down, timestampMs, dev) {
      let set = sources.get(action);
      if (!set) { set = new Set(); sources.set(action, set); }
      const before = set.size;
      if (down) set.add(source); else set.delete(source);
      device = dev;
      if (before === 0 && set.size > 0) emit(action, true, timestampMs);
      else if (before > 0 && set.size === 0) emit(action, false, timestampMs);
    },
    releaseAll(timestampMs) {
      for (const [action, set] of sources) {
        if (set.size > 0) { set.clear(); emit(action, false, timestampMs); }
      }
    },
    advance() {
      curPressed = pendingPressed;
      curReleased = pendingReleased;
      curEvents = pendingEvents;
      pendingPressed = new Set();
      pendingReleased = new Set();
      pendingEvents = [];
    },
    onEvent(fn) {
      listeners.add(fn);
      return () => { listeners.delete(fn); };
    },
  };
}

/** Reverse map KeyboardEvent.code -> actions. */
export function buildKeyMap(keys: Record<Action, string[]>): Map<string, Action[]> {
  const map = new Map<string, Action[]>();
  for (const action of ALL_ACTIONS) {
    for (const code of keys[action] ?? []) {
      const list = map.get(code);
      if (list) { if (!list.includes(action)) list.push(action); } else map.set(code, [action]);
    }
  }
  return map;
}

export interface KeyLike { code: string; repeat: boolean; timeStamp: number }

/** Feed a keydown/keyup. Returns true if the key is mapped (caller prevents default). */
export function handleKey(input: InputSystem, keyMap: Map<string, Action[]>, e: KeyLike, down: boolean): boolean {
  const actions = keyMap.get(e.code);
  if (!actions) return false;
  if (e.repeat && down) return true; // auto-repeat must not count as a new press
  for (const a of actions) input.setSource(a, `k:${e.code}`, down, e.timeStamp, 'keyboard');
  return true;
}

/** Standard-mapping gamepad to the set of actions currently asserted. */
export function mapGamepad(buttons: readonly boolean[], axes: readonly number[]): Set<Action> {
  const out = new Set<Action>();
  const b = (i: number): boolean => buttons[i] === true;
  if (b(0)) out.add('a');
  if (b(2)) out.add('b');
  if (b(3)) out.add('c');
  if (b(1)) out.add('back');
  if (b(5) || b(7) || b(4) || b(6)) out.add('run');
  if (b(9)) out.add('pause');
  if (b(8)) out.add('replay');
  const x = axes[0] ?? 0;
  const y = axes[1] ?? 0;
  if (b(12) || y < -0.5) out.add('up');
  if (b(13) || y > 0.5) out.add('down');
  if (b(14) || x < -0.5) out.add('left');
  if (b(15) || x > 0.5) out.add('right');
  return out;
}

/** Poll one pad and push edges into the input system. `held` remembers the previous poll. */
export function pollGamepad(
  input: InputSystem, held: Set<Action>, buttons: readonly boolean[], axes: readonly number[], nowMs: number,
): void {
  const now = mapGamepad(buttons, axes);
  for (const a of ALL_ACTIONS) {
    const was = held.has(a);
    const is = now.has(a);
    if (was !== is) input.setSource(a, 'g:0', is, nowMs, 'gamepad');
  }
  held.clear();
  for (const a of now) held.add(a);
}
