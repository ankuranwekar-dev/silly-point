import { describe, expect, it } from 'vitest';
import type { Song } from './format';
import { INSTRUMENTS } from './songs/instruments';
import { compileSong, locateStep, scheduleWindow, songFinished, stepTime } from './schedule';
import { parseRow } from './notation';

/** Two bars of eight steps: a note on every step of pattern 0, a note on step 0 only of pattern 1. */
function toy(over: Partial<Song> = {}): Song {
  const row = (s: string) => parseRow(s, 8, false);
  return {
    id: 'menu', bpm: 120, stepsPerBeat: 4, swing: 0,
    channels: [{ name: 'a', inst: 'lead', vol: 1, pan: 0 }, { name: 'b', inst: 'bass', vol: 1, pan: 0 }],
    instruments: INSTRUMENTS,
    patterns: [
      { steps: 8, channels: [row('C4 D4 E4 F4 G4 A4 B4 C5'), row('C2*8')] },
      { steps: 8, channels: [row('G4*4 . . . .'), row('. . . . . . . .')] },
    ],
    order: [0, 1], loopStart: 0, loops: true,
    ...over,
  };
}

describe('step timing', () => {
  it('at 120 bpm a sixteenth is 0.125 s and event times are exact multiples', () => {
    const c = compileSong(toy());
    expect(c.stepSeconds).toBeCloseTo(0.125, 12);
    expect(c.totalSteps).toBe(16);
    expect(c.totalSeconds).toBeCloseTo(2, 12);
    const evs = scheduleWindow(c, false, 0, 1).filter((e) => e.channel === 0);
    expect(evs.map((e) => e.time)).toEqual([0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875]);
    expect(evs.map((e) => e.notes[0])).toEqual([60, 62, 64, 65, 67, 69, 71, 72]);
    expect(evs[0]!.duration).toBeCloseTo(0.125, 12);
    expect(evs[0]!.inst).toBe('lead');
  });
  it('note lengths become seconds and instruments can be overridden per note', () => {
    const song = toy();
    song.patterns[1]!.channels[0]![0]!.inst = 'bell';
    const c = compileSong(song);
    const ev = scheduleWindow(c, false, 1, 1.01)[0]!;
    expect(ev.time).toBe(1);
    expect(ev.duration).toBeCloseTo(0.5, 12);
    expect(ev.inst).toBe('bell');
  });
  it('windows tile exactly: no note is dropped or doubled at a boundary', () => {
    const c = compileSong(toy());
    const whole = scheduleWindow(c, true, 0, 5.37);
    const parts = [];
    for (let t = 0; t < 5.37; t += 0.1) parts.push(...scheduleWindow(c, true, t, Math.min(t + 0.1, 5.37)));
    expect(parts.length).toBe(whole.length);
    expect(parts.map((e) => e.time)).toEqual(whole.map((e) => e.time));
  });
  it('swing delays odd steps only', () => {
    const c = compileSong(toy({ swing: 0.25 }));
    expect(stepTime(c, 0)).toBe(0);
    expect(stepTime(c, 1)).toBeCloseTo(0.125 + 0.03125, 12);
    expect(stepTime(c, 2)).toBeCloseTo(0.25, 12);
  });
});

describe('looping', () => {
  it('a looping song wraps to the loop point; the loop is sample-accurate (a multiplication, not a running sum)', () => {
    const c = compileSong(toy({ loopStart: 1 }));
    expect(c.loopStartStep).toBe(8);
    expect(c.loopSteps).toBe(8);
    expect(locateStep(c, 15, true)).toBe(15);
    expect(locateStep(c, 16, true)).toBe(8);
    expect(locateStep(c, 24, true)).toBe(8);
    expect(locateStep(c, 25, true)).toBe(9);
    const evs = scheduleWindow(c, true, 2, 2.2);
    expect(evs.length).toBe(1);
    expect(evs[0]!.time).toBe(2);
    expect(evs[0]!.notes[0]).toBe(67);
    // Far into the future the time is still exactly step * stepSeconds.
    const far = 1_000_000;
    expect(stepTime(c, far)).toBe(far * 0.125);
    expect(locateStep(c, far, true)).toBe(8 + ((far - 8) % 8));
  });
  it('a one-shot stops at its end', () => {
    const c = compileSong(toy());
    expect(locateStep(c, 16, false)).toBe(-1);
    expect(scheduleWindow(c, false, 1, 5).length).toBeGreaterThan(0);
    expect(scheduleWindow(c, false, 2, 5).length).toBe(0);
    expect(songFinished(c, 1.8)).toBe(false);
    expect(songFinished(c, 2)).toBe(true);
  });
  it('empty or backwards windows return nothing', () => {
    const c = compileSong(toy());
    expect(scheduleWindow(c, true, 1, 1)).toEqual([]);
    expect(scheduleWindow(c, true, 2, 1)).toEqual([]);
  });
  it('rejects an order entry that points nowhere', () => {
    expect(() => compileSong(toy({ order: [0, 9] }))).toThrow(/missing pattern/);
  });
});
