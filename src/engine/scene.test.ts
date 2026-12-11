import { describe, expect, it } from 'vitest';
import type { GameContext } from './context';
import { NO_INPUT } from './input';
import type { Renderer } from './renderer';
import type { Scene } from './scene';
import { createSceneManager } from './scene';

function makeScene(name: string, log: string[], extra: Partial<Scene> = {}): Scene {
  return {
    name,
    enter: () => { log.push(`${name}:enter`); },
    exit: () => { log.push(`${name}:exit`); },
    resume: () => { log.push(`${name}:resume`); },
    update: () => { log.push(`${name}:update`); },
    render: () => { log.push(`${name}:render`); },
    ...extra,
  };
}
const fakeR = { width: 384, height: 216, rect: () => {}, withAlpha: (_a: number, fn: () => void) => { fn(); } } as unknown as Renderer;
const ctx = {} as GameContext;

describe('scene stack', () => {
  it('push/pop call enter, exit and resume; only top updates', () => {
    const log: string[] = [];
    const m = createSceneManager(() => ctx);
    m.push(makeScene('A', log));
    m.push(makeScene('B', log));
    m.update(1 / 60, NO_INPUT);
    expect(log).toEqual(['A:enter', 'B:enter', 'B:update']);
    log.length = 0;
    m.pop();
    expect(log).toEqual(['B:exit', 'A:resume']);
    expect(m.depth).toBe(1);
  });
  it('replace swaps the top', () => {
    const log: string[] = [];
    const m = createSceneManager(() => ctx);
    m.push(makeScene('A', log));
    m.replace(makeScene('B', log));
    expect(log).toEqual(['A:enter', 'A:exit', 'B:enter']);
    expect(m.top()?.name).toBe('B');
    expect(m.depth).toBe(1);
  });
  it('renders only the top unless it is an overlay', () => {
    const log: string[] = [];
    const m = createSceneManager(() => ctx);
    m.push(makeScene('A', log));
    m.push(makeScene('B', log));
    log.length = 0;
    m.render(fakeR, 0);
    expect(log).toEqual(['B:render']);
    m.push(makeScene('P', log, { overlay: true }));
    log.length = 0;
    m.render(fakeR, 0);
    expect(log).toEqual(['B:render', 'P:render']);
  });
  it('a fade swaps scenes at the midpoint and blocks input meanwhile', () => {
    const log: string[] = [];
    const m = createSceneManager(() => ctx);
    m.push(makeScene('A', log));
    m.replace(makeScene('B', log), { kind: 'fade', ms: 400 });
    expect(m.transitioning).toBe(true);
    expect(m.top()?.name).toBe('A');
    for (let i = 0; i < 11; i++) m.update(0.016, NO_INPUT); // 176 ms
    expect(m.top()?.name).toBe('A');
    for (let i = 0; i < 3; i++) m.update(0.016, NO_INPUT); // 224 ms
    expect(m.top()?.name).toBe('B');
    for (let i = 0; i < 20; i++) m.update(0.016, NO_INPUT);
    expect(m.transitioning).toBe(false);
  });
  it('queues operations requested during a transition', () => {
    const log: string[] = [];
    const m = createSceneManager(() => ctx);
    m.push(makeScene('A', log));
    m.push(makeScene('B', log), 'wipe');
    m.push(makeScene('C', log));
    for (let i = 0; i < 80; i++) m.update(0.016, NO_INPUT);
    expect(m.depth).toBe(3);
    expect(m.top()?.name).toBe('C');
  });
  it('draws every transition kind without throwing', () => {
    for (const kind of ['fade', 'wipe', 'slats'] as const) {
      const m = createSceneManager(() => ctx);
      m.push(makeScene('A', []));
      m.push(makeScene('B', []), kind);
      for (let i = 0; i < 40; i++) { m.update(0.016, NO_INPUT); m.render(fakeR, 0.5); }
      expect(m.top()?.name).toBe('B');
    }
  });
});
