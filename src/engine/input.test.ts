import { describe, expect, it } from 'vitest';
import { DEFAULT_KEYS } from '../core/constants';
import type { Action } from '../core/types';
import { buildKeyMap, createInput, handleKey, mapGamepad, pollGamepad } from './input';
import { createTouchController } from './touch';
import { computeLayout } from './layout';
import { computeTouchGeometry, DEFAULT_TOUCH_LAYOUT } from './touchgeom';

const key = (code: string, repeat = false, timeStamp = 0) => ({ code, repeat, timeStamp });

describe('keyboard', () => {
  const map = buildKeyMap(DEFAULT_KEYS);
  it('maps codes through settings keys, including alternates', () => {
    const input = createInput();
    expect(handleKey(input, map, key('KeyZ'), true)).toBe(true);
    expect(handleKey(input, map, key('Enter'), true)).toBe(true);
    input.advance();
    expect(input.held('a')).toBe(true);
    expect(handleKey(input, map, key('KeyQ'), true)).toBe(false);
  });
  it('ignores auto-repeat for pressed', () => {
    const input = createInput();
    handleKey(input, map, key('KeyZ', false, 10), true);
    input.advance();
    expect(input.pressed('a')).toBe(true);
    handleKey(input, map, key('KeyZ', true, 500), true);
    handleKey(input, map, key('KeyZ', true, 516), true);
    input.advance();
    expect(input.pressed('a')).toBe(false);
    expect(input.held('a')).toBe(true);
    expect(input.events()).toHaveLength(0);
  });
  it('pressed and released last exactly one update', () => {
    const input = createInput();
    handleKey(input, map, key('KeyX'), true);
    input.advance();
    expect(input.pressed('b')).toBe(true);
    input.advance();
    expect(input.pressed('b')).toBe(false);
    expect(input.held('b')).toBe(true);
    handleKey(input, map, key('KeyX'), false);
    input.advance();
    expect(input.released('b')).toBe(true);
    expect(input.held('b')).toBe(false);
  });
  it('two keys on one action: held until both are up', () => {
    const input = createInput();
    handleKey(input, map, key('KeyZ'), true);
    handleKey(input, map, key('Enter'), true);
    handleKey(input, map, key('KeyZ'), false);
    input.advance();
    expect(input.held('a')).toBe(true);
    expect(input.events().filter((e) => e.action === 'a')).toHaveLength(1);
  });
  it('dir() from arrows, opposite arrows cancel', () => {
    const input = createInput();
    handleKey(input, map, key('ArrowUp'), true);
    handleKey(input, map, key('KeyD'), true);
    expect(input.dir()).toBe('NE');
    handleKey(input, map, key('ArrowDown'), true);
    expect(input.dir()).toBe('E');
  });
  it('event timestamps use event time minus input lag, in order', () => {
    const input = createInput(() => 25);
    handleKey(input, map, key('KeyZ', false, 1000), true);
    handleKey(input, map, key('KeyZ', false, 1090), false);
    input.advance();
    expect(input.events().map((e) => [e.action, e.down, e.timeMs])).toEqual([['a', true, 975], ['a', false, 1065]]);
  });
  it('releaseAll clears stuck keys', () => {
    const input = createInput();
    handleKey(input, map, key('KeyZ'), true);
    input.releaseAll(5);
    input.advance();
    expect(input.held('a')).toBe(false);
    expect(input.released('a')).toBe(true);
  });
});

describe('gamepad', () => {
  it('maps standard buttons and stick', () => {
    const b = Array.from({ length: 17 }, () => false);
    b[0] = true; b[12] = true;
    const s = mapGamepad(b, [0.9, 0]);
    expect([...s].sort()).toEqual(['a', 'right', 'up']);
  });
  it('emits edges with poll time', () => {
    const input = createInput();
    const held = new Set<Action>();
    const b = Array.from({ length: 17 }, () => false);
    pollGamepad(input, held, b, [0, 0], 1);
    b[0] = true;
    pollGamepad(input, held, b, [0, 0], 20);
    b[0] = false;
    pollGamepad(input, held, b, [0, 0], 40);
    input.advance();
    expect(input.events().map((e) => [e.down, e.timeMs])).toEqual([[true, 20], [false, 40]]);
    expect(input.device).toBe('gamepad');
  });
});

describe('multi-touch', () => {
  const layout = computeLayout(852, 393, 3);
  const geom = computeTouchGeometry(layout, DEFAULT_TOUCH_LAYOUT);
  const make = () => {
    const input = createInput();
    return { input, touch: createTouchController(input, () => geom) };
  };
  it('holds the D-pad while tapping a button', () => {
    const { input, touch } = make();
    const pad = geom.dpad!;
    const a = geom.buttons.find((b) => b.action === 'a')!;
    expect(touch.down(1, pad.cx + pad.r * 0.7, pad.cy, 100)).toBe(true);
    expect(touch.down(2, a.cx, a.cy, 110)).toBe(true);
    input.advance();
    expect(input.held('right')).toBe(true);
    expect(input.held('a')).toBe(true);
    expect(input.dir()).toBe('E');
    touch.up(2, 150);
    input.advance();
    expect(input.held('a')).toBe(false);
    expect(input.held('right')).toBe(true);
  });
  it('dragging the pad changes direction cleanly', () => {
    const { input, touch } = make();
    const pad = geom.dpad!;
    touch.down(1, pad.cx, pad.cy - pad.r * 0.7, 0);
    expect(input.dir()).toBe('N');
    touch.move(1, pad.cx + pad.r * 0.5, pad.cy - pad.r * 0.5, 5);
    expect(input.dir()).toBe('NE');
    touch.move(1, pad.cx, pad.cy, 9);
    expect(input.dir()).toBeNull();
    touch.up(1, 12);
  });
  it('sliding a finger off a button releases it', () => {
    const { input, touch } = make();
    const a = geom.buttons.find((b) => b.action === 'a')!;
    touch.down(3, a.cx, a.cy, 0);
    touch.move(3, 5, 5, 4);
    expect(input.held('a')).toBe(false);
  });
  it('two fingers on the same button need both lifted', () => {
    const { input, touch } = make();
    const a = geom.buttons.find((b) => b.action === 'a')!;
    touch.down(1, a.cx, a.cy, 0);
    touch.down(2, a.cx, a.cy, 1);
    touch.up(1, 2);
    expect(input.held('a')).toBe(true);
    touch.up(2, 3);
    expect(input.held('a')).toBe(false);
  });
});
