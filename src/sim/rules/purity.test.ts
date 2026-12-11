import { describe, expect, it } from 'vitest';
import { createRng } from '../../core';
import type { BallOutcome, MatchState } from '../../core';
import {
  advanceClock, applyBall, applyToss, canEnforceFollowOn, createMatch, currentInnings, declare, eligibleBowlers,
  endOfSessionPending, enforceFollowOn, newBallAvailable, setBowler, setNextBatter, startNextInnings, takeNewBall,
} from './index';
import { A, deepFreeze, E, oneDay, oneDayConfig, outcomeFor, over, testMatch, TINY_TEST } from './testing';

const TOKENS = ['.', '.', '.', '1', '1', '2', '3', '4', '6', 'wd', 'nb', 'nb2', 'b1', 'lb1', 'W:bowled', 'W:caught', 'W:lbw', 'W:runOut>bat', 'W:runOut>bowl*', 'wd/W:stumped', 'nb/W:runOut>bat', 'wd4'];

/** Plays seeded random balls to the end of the match; returns every state along the way. */
function randomMatch(seed: number, overs = 5, xiSize = 4): { final: MatchState; steps: Array<BallOutcome | 'next'>; states: MatchState[] } {
  const rng = createRng(seed);
  let s = oneDay({ overs, xiSize, rules: { maxOversPerBowler: null } });
  const steps: Array<BallOutcome | 'next'> = [];
  const states: MatchState[] = [s];
  let guard = 0;
  while (s.status !== 'finished' && guard++ < 2000) {
    if (s.status === 'inningsBreak') { steps.push('next'); s = startNextInnings(s); states.push(s); continue; }
    const inn = currentInnings(s)!;
    const bowler = inn.currentBowlerId ?? rng.pick(eligibleBowlers(s));
    const o = outcomeFor(s, rng.pick(TOKENS), bowler);
    steps.push(o);
    s = applyBall(s, o);
    states.push(s);
  }
  return { final: s, steps, states };
}

describe('purity', () => {
  it('never mutates its input (deep-frozen states, a whole random match)', () => {
    const rng = createRng(99);
    let s = deepFreeze(oneDay({ overs: 3, xiSize: 4, rules: { maxOversPerBowler: null } }));
    let guard = 0;
    while (s.status !== 'finished' && guard++ < 500) {
      if (s.status === 'inningsBreak') { s = deepFreeze(startNextInnings(s)); continue; }
      const inn = currentInnings(s)!;
      const bowler = inn.currentBowlerId ?? rng.pick(eligibleBowlers(s));
      s = deepFreeze(applyBall(s, deepFreeze(outcomeFor(s, rng.pick(TOKENS), bowler))));
    }
    expect(s.status).toBe('finished');
  });
  it('setBowler, setNextBatter, createMatch and applyToss do not mutate', () => {
    const m = deepFreeze(createMatch(oneDayConfig()));
    const t = deepFreeze(applyToss(m, { winner: 'AUS', elected: 'bowl' }));
    const b = deepFreeze(setBowler(t, A(4)));
    const w = deepFreeze(over(t, A(4), 'W:bowled'));
    expect(() => setNextBatter(w, E(9))).not.toThrow();
    expect(b.innings[0]!.currentBowlerId).toBe(A(4));
    expect(t.innings[0]!.currentBowlerId).toBeNull();
  });
  it('the Test functions do not mutate', () => {
    let s = deepFreeze(testMatch({ test: TINY_TEST, xiSize: 3 }));
    s = deepFreeze(over(s, A(3), '. . . . . .'));
    s = deepFreeze(over(s, A(2), '. . . . . .'));
    expect(endOfSessionPending(s)).toBe(true);
    s = deepFreeze(advanceClock(s));
    s = deepFreeze(declare(s));
    expect(canEnforceFollowOn(s)).toBe(false);
    s = deepFreeze(startNextInnings(s));
    s = deepFreeze(over(s, E(3), '. . . . . .'));
    expect(newBallAvailable(s)).toBe(true);
    s = deepFreeze(takeNewBall(s));
    s = deepFreeze(over(s, E(2), 'W:bowled W:bowled'));
    s = deepFreeze(enforceFollowOn(s, false));
    expect(s.status).toBe('inningsBreak');
  });
});

describe('determinism and serialisation', () => {
  it.each([1, 2, 3, 4, 5, 6, 7, 8])('seed %i replays to a deep-equal state', (seed) => {
    const a = randomMatch(seed);
    let s = oneDay({ overs: 5, xiSize: 4, rules: { maxOversPerBowler: null } });
    for (const step of a.steps) s = step === 'next' ? startNextInnings(s) : applyBall(s, step);
    expect(s).toEqual(a.final);
  });
  it.each([11, 12, 13, 14, 15, 16])('seed %i: state survives JSON and keeps going identically', (seed) => {
    const { states } = randomMatch(seed);
    for (const st of states) {
      expect(JSON.parse(JSON.stringify(st))).toEqual(st);
    }
  });
  it.each([21, 22, 23, 24, 25, 26, 27, 28, 29, 30])('seed %i: scorebook invariants hold', (seed) => {
    const { final } = randomMatch(seed, 5, 4);
    for (const inn of final.innings) {
      const e = inn.extras;
      const extras = e.wides + e.noBalls + e.byes + e.legByes;
      expect(inn.batters.reduce((n, b) => n + b.runs, 0) + extras).toBe(inn.runs);
      expect(inn.bowlers.reduce((n, b) => n + b.runs, 0) + e.byes + e.legByes).toBe(inn.runs);
      expect(inn.bowlers.reduce((n, b) => n + b.balls, 0)).toBe(inn.balls);
      expect(inn.bowlers.reduce((n, b) => n + b.wickets, 0)).toBeLessThanOrEqual(inn.wickets);
      expect(inn.batters.filter((b) => b.status === 'out')).toHaveLength(inn.wickets);
      expect(inn.fallOfWickets).toHaveLength(inn.wickets);
      expect(inn.partnerships.reduce((n, p) => n + p.runs, 0)).toBe(inn.runs);
      expect(inn.log.reduce((n, r) => n + r.runs, 0)).toBe(inn.runs);
      expect(inn.log.filter((r) => r.legal)).toHaveLength(inn.balls);
      expect(inn.wickets).toBeLessThanOrEqual(3);
      expect(inn.closed).toBe(true);
    }
    expect(final.sequence).toBe(final.innings.reduce((n, i) => n + i.log.length, 0));
    expect(final.result).not.toBeNull();
  });
  it('a loaded save can continue to be played', () => {
    const s = over(oneDay(), A(11), '1 4');
    const loaded = JSON.parse(JSON.stringify(s)) as MatchState;
    expect(applyBall(loaded, outcomeFor(loaded, '2', A(11)))).toEqual(applyBall(s, outcomeFor(s, '2', A(11))));
  });
});
