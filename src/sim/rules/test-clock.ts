import type { MatchState, TestClock, TestLength } from '../../core';
import { RulesError } from './errors';
import { currentInnings } from './innings';

/*
 * Test clock design: the clock is NOT folded into applyBall. applyBall counts legal
 * balls into clock.ballsToday, but when a session (or day) is due to end it refuses
 * further deliveries until the caller invokes advanceClock(). This keeps the break
 * visible to the UI (lunch, tea, stumps) and to simulate-ahead loops, which must stop there.
 * The one exception is the very last ball of the last day: nothing can follow, so the
 * match is simply drawn (unless already decided) inside applyBall.
 *
 * Sessions are measured in legal balls and a break only happens between overs, so
 * play always runs to the end of the over in progress.
 */

export function startClock(): TestClock {
  return { day: 1, session: 1, ballsToday: 0 };
}

export function dayBalls(t: TestLength): number {
  return t.oversPerDay * 6;
}

/** Legal balls into the day at which a session ends: the day split into three equal parts. */
export function sessionEndBalls(t: TestLength, session: 1 | 2 | 3): number {
  return Math.floor((dayBalls(t) * session) / 3);
}

/** True when play is between overs (or between innings), so a break may be taken. */
function atBreakPoint(state: MatchState): boolean {
  if (state.status === 'inningsBreak') return true;
  const inn = currentInnings(state);
  return inn !== null && !inn.closed && inn.currentBowlerId === null && inn.balls % 6 === 0;
}

/** The final day's allocation has been bowled and play is at a break point: the match is out of time. */
export function timeIsUp(state: MatchState): boolean {
  const t = state.config.test;
  const c = state.clock;
  if (t === null || c === null) return false;
  if (c.day < t.days || c.ballsToday < dayBalls(t)) return false;
  const inn = currentInnings(state);
  return atBreakPoint(state) || (inn !== null && inn.closed);
}

/** A session (lunch, tea or stumps) is due and has not yet been taken. */
export function endOfSessionPending(state: MatchState): boolean {
  const t = state.config.test;
  const c = state.clock;
  if (t === null || c === null) return false;
  if (state.status !== 'inProgress' && state.status !== 'inningsBreak') return false;
  return c.ballsToday >= sessionEndBalls(t, c.session) && atBreakPoint(state);
}

/** Takes the pending break: next session, or stumps and the next morning. */
export function advanceClock(state: MatchState): MatchState {
  const t = state.config.test;
  const c = state.clock;
  if (t === null || c === null) throw new RulesError('only Tests have a clock');
  if (!endOfSessionPending(state)) throw new RulesError('no session break is pending');
  let next: TestClock;
  if (c.session < 3) {
    next = { day: c.day, session: (c.session + 1) as 2 | 3, ballsToday: c.ballsToday };
  } else {
    next = { day: c.day + 1, session: 1, ballsToday: c.ballsToday - dayBalls(t) };
  }
  return { ...state, clock: next };
}

/** Legal balls left in the match, by the clock (Tests only; null otherwise). */
export function matchBallsRemaining(state: MatchState): number | null {
  const t = state.config.test;
  const c = state.clock;
  if (t === null || c === null) return null;
  return Math.max(0, (t.days - c.day + 1) * dayBalls(t) - c.ballsToday);
}
