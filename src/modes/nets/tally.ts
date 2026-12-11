/** The Nets running tally: balls, runs, wickets and how well the shots were timed. */
import type { BallReport, GradeBucket } from '../../game/delivery';
import { GRADE_BUCKETS } from '../../game/delivery';

export interface Tally {
  /** Legal balls (wides and no-balls are not counted). */
  balls: number;
  /** Every ball bowled, extras included. */
  deliveries: number;
  runs: number;
  wickets: number;
  extras: number;
  fours: number;
  sixes: number;
  grades: Record<GradeBucket, number>;
  /** Sum of signed timing errors in ms (negative = early) and the count, for the averages. */
  timingSum: number;
  timingAbsSum: number;
  timingN: number;
}

export function emptyTally(): Tally {
  const grades = {} as Record<GradeBucket, number>;
  for (const g of GRADE_BUCKETS) grades[g] = 0;
  return { balls: 0, deliveries: 0, runs: 0, wickets: 0, extras: 0, fours: 0, sixes: 0, grades, timingSum: 0, timingAbsSum: 0, timingN: 0 };
}

export function addBall(t: Tally, r: BallReport): Tally {
  const grades = { ...t.grades };
  grades[r.bucket] += 1;
  const timed = r.timingMs !== null;
  return {
    balls: t.balls + (r.legal ? 1 : 0),
    deliveries: t.deliveries + 1,
    runs: t.runs + r.totalRuns,
    wickets: t.wickets + (r.wicket ? 1 : 0),
    extras: t.extras + r.penalty + r.byes + r.legByes,
    fours: t.fours + (r.boundary === 4 && r.batRuns > 0 ? 1 : 0),
    sixes: t.sixes + (r.boundary === 6 && r.batRuns > 0 ? 1 : 0),
    grades,
    timingSum: t.timingSum + (timed ? r.timingMs! : 0),
    timingAbsSum: t.timingAbsSum + (timed ? Math.abs(r.timingMs!) : 0),
    timingN: t.timingN + (timed ? 1 : 0),
  };
}

/** Mean signed timing error in ms, or null with no shots yet. Negative = early on average. */
export function meanTiming(t: Tally): number | null {
  return t.timingN > 0 ? t.timingSum / t.timingN : null;
}

export function meanAbsTiming(t: Tally): number | null {
  return t.timingN > 0 ? t.timingAbsSum / t.timingN : null;
}

/** Overs in cricket notation: 14 balls is "2.2". */
export function oversText(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

export const GRADE_SHORT: Record<GradeBucket, string> = {
  perfect: 'PERF', good: 'GOOD', early: 'EARLY', late: 'LATE', veryEarly: 'V.EARLY', veryLate: 'V.LATE', noShot: 'NO SHOT',
};
