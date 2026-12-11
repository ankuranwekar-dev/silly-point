import { describe, expect, it } from 'vitest';
import type { BallReport } from '../../game/delivery';
import { addBall, emptyTally, meanAbsTiming, meanTiming, oversText } from './tally';

function report(over: Partial<BallReport> = {}): BallReport {
  return {
    shot: 'coverDrive', grade: 'good', timingMs: -10, contact: 'bat', edge: null, batRuns: 1, byes: 0, legByes: 0, penalty: 0,
    totalRuns: 1, legal: true, extra: 'none', boundary: 0, wicket: null, speedKph: 130, headline: '1 RUN', detail: '', caption: '',
    signal: null, commentary: 'single', crowd: null, hitIntoField: true, bucket: 'good', ...over,
  };
}

describe('Nets tally', () => {
  it('starts empty', () => {
    const t = emptyTally();
    expect(t.balls + t.runs + t.wickets).toBe(0);
    expect(Object.values(t.grades).every((n) => n === 0)).toBe(true);
    expect(meanTiming(t)).toBeNull();
  });

  it('counts runs, balls and the timing histogram', () => {
    let t = emptyTally();
    t = addBall(t, report());
    t = addBall(t, report({ grade: 'perfect', bucket: 'perfect', batRuns: 4, totalRuns: 4, boundary: 4, timingMs: 2 }));
    t = addBall(t, report({ shot: null, grade: null, bucket: 'noShot', timingMs: null, batRuns: 0, totalRuns: 0 }));
    expect(t.balls).toBe(3);
    expect(t.runs).toBe(5);
    expect(t.fours).toBe(1);
    expect(t.grades.good).toBe(1);
    expect(t.grades.perfect).toBe(1);
    expect(t.grades.noShot).toBe(1);
    expect(meanTiming(t)).toBeCloseTo(-4, 6);
    expect(meanAbsTiming(t)).toBeCloseTo(6, 6);
  });

  it('does not count a wide as a ball faced but does count its run and the delivery', () => {
    const t = addBall(emptyTally(), report({ extra: 'wide', legal: false, penalty: 1, totalRuns: 1, batRuns: 0, shot: null, grade: null, bucket: 'noShot', timingMs: null }));
    expect(t.balls).toBe(0);
    expect(t.deliveries).toBe(1);
    expect(t.runs).toBe(1);
    expect(t.extras).toBe(1);
  });

  it('counts wickets and sixes, and does not mutate the previous tally', () => {
    const a = emptyTally();
    const b = addBall(a, report({ wicket: 'bowled', batRuns: 0, totalRuns: 0 }));
    const c = addBall(b, report({ boundary: 6, batRuns: 6, totalRuns: 6 }));
    expect(a.wickets).toBe(0);
    expect(b.wickets).toBe(1);
    expect(c.sixes).toBe(1);
    expect(c.runs).toBe(6);
  });

  it('writes overs in cricket notation', () => {
    expect(oversText(0)).toBe('0.0');
    expect(oversText(14)).toBe('2.2');
    expect(oversText(6)).toBe('1.0');
  });
});
