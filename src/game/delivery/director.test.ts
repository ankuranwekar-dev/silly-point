import { describe, expect, it } from 'vitest';
import type { Action } from '../../core';
import type { ActionEvent, InputState } from '../../engine';
import { BallDirector, batterAnimPosition } from './director';
import type { DirectorHooks } from './director';
import type { BallRequest } from './types';
import { getGround, getTeam, kitsForMatch } from '../../data';

function fakeInput(events: ActionEvent[] = []): InputState {
  return {
    held: () => false, pressed: () => false, released: () => false, dir: () => null, events: () => events, device: 'keyboard',
  };
}

function request(human: 'bat' | 'bowl'): BallRequest {
  const ind = getTeam('IND');
  const aus = getTeam('AUS');
  const kits = kitsForMatch(ind, aus, 'oneDay');
  const bowler = aus.squad.find((p) => p.bowling?.style === 'fast')!;
  return {
    seed: 99, human, bowler, striker: ind.squad[0]!, nonStriker: ind.squad[1]!, keeper: aus.squad.find((p) => p.role === 'keeper')!,
    batKit: kits.home, fieldKit: kits.away, ground: getGround(ind.homeGroundId),
    conditions: { pitch: getGround(ind.homeGroundId).pitch, wear: 0.2, weather: 'sunny', light: 'day', ballAgeOvers: 5, ball: 'white' },
    difficulty: 'firstClass', gameSpeed: 0.7,
  };
}

function hooks(): DirectorHooks & { done: number } {
  const h = {
    done: 0, sfx() {}, crowd() {}, haptic() {}, onPause() {}, onDone() { h.done++; }, recentLines: [] as string[], now: () => 0,
  };
  return h;
}

describe('BallDirector', () => {
  it('plays a leave from first stride to the done callback in a sensible time', () => {
    const h = hooks();
    let wall = 1000;
    const d = new BallDirector(request('bat'), { ...h, now: () => wall });
    let frames = 0;
    while (d.phase !== 'done' && frames < 60 * 30) {
      wall += 1000 / 60;
      d.update(1 / 60, fakeInput());
      frames++;
    }
    expect(d.phase).toBe('done');
    expect(h.done).toBe(1);
    const seconds = frames / 60;
    // The brief: a dot ball takes about 6 to 8 seconds end to end.
    expect(seconds).toBeGreaterThan(3);
    expect(seconds).toBeLessThan(10);
    expect(d.report!.shot).toBeNull();
  });

  it('is deterministic: the same request gives the same report', () => {
    const run = (): string => {
      let wall = 0;
      const d = new BallDirector(request('bat'), { ...hooks(), now: () => wall });
      for (let i = 0; i < 60 * 20 && d.phase !== 'done'; i++) { wall += 1000 / 60; d.update(1 / 60, fakeInput()); }
      return JSON.stringify(d.report);
    };
    expect(run()).toBe(run());
  });

  it('turns a bowling tap into a release error and plays the CPU batter', () => {
    const h = hooks();
    let wall = 0;
    const d = new BallDirector(request('bowl'), { ...h, now: () => wall });
    const press = (action: Action): ActionEvent => ({ action, down: true, timeMs: wall });
    d.update(1 / 60, fakeInput([press('a')]));
    let tapped = false;
    for (let i = 0; i < 60 * 25 && d.phase !== 'done'; i++) {
      wall += 1000 / 60;
      const ev: ActionEvent[] = [];
      if (!tapped && d.T >= d.tl.landT) { ev.push({ action: 'a', down: true, timeMs: wall }); tapped = true; }
      d.update(1 / 60, fakeInput(ev));
    }
    expect(d.phase).toBe('done');
    expect(d.tapped).not.toBeNull();
    expect(Math.abs(d.tapped!)).toBeLessThan(0.1);
  });

  it('puts the contact frame of the art on the contact moment of the physics', () => {
    const before = batterAnimPosition('driveCover', 0);
    const end = batterAnimPosition('driveCover', 1);
    expect(before).toBe(0);
    expect(end).toBeCloseTo(1, 6);
    const mid = batterAnimPosition('driveCover', 0.45);
    expect(mid).toBeCloseTo(5 / 9, 2);
  });
});
