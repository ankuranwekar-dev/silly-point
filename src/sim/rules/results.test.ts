import { describe, expect, it } from 'vitest';
import type { MatchState } from '../../core';
import { applyBall, currentInnings, declare, startNextInnings } from './index';
import { A, E, oneDay, outcomeFor, over, play } from './testing';

const inn = (s: MatchState, i = s.current) => s.innings[i]!;

/** One-over, 3-a-side match (a Super Over shape): ENG bat first. */
const superOver = () => oneDay({ overs: 1, xiSize: 3 });
const firstInnings = (script: string) => startNextInnings(over(superOver(), A(3), script));

describe('innings end', () => {
  it('all out with a 3-player side is 2 wickets', () => {
    const s = over(superOver(), A(3), 'W:bowled W:bowled');
    expect(inn(s).closed).toBe(true);
    expect(inn(s).closeReason).toBe('allOut');
    expect(s.status).toBe('inningsBreak');
  });
  it('one wicket down is not all out with 3 players', () => {
    expect(inn(over(superOver(), A(3), 'W:bowled')).closed).toBe(false);
  });
  it('all out with 11 players is 10 wickets', () => {
    let s = oneDay({ overs: 20, rules: { maxOversPerBowler: null } });
    for (let i = 0; i < 9; i++) s = over(s, i % 2 === 0 ? A(11) : A(10), 'W:bowled'.concat(' . . . . .'));
    expect(inn(s).wickets).toBe(9);
    expect(inn(s).closed).toBe(false);
    s = over(s, A(10), 'W:bowled');
    expect(inn(s).closeReason).toBe('allOut');
  });
  it('closes when the overs are bowled', () => {
    const s = over(superOver(), A(3), '1 . . . . .');
    expect(inn(s).closeReason).toBe('overs');
    expect(inn(s).batters.filter((b) => b.status === 'notOut')).toHaveLength(2);
  });
  it('wides do not use up the overs', () => {
    expect(inn(over(superOver(), A(3), 'wd . . . . .')).closed).toBe(false);
  });
  it('declares a pending innings as not applicable in one-day', () => {
    expect(() => declare(superOver())).toThrow();
  });
  it('applyBall refuses once the innings is closed', () => {
    const s = over(superOver(), A(3), '1 . . . . .');
    expect(() => applyBall(s, outcomeFor(oneDay(), '.', A(1)))).toThrow();
  });
});

describe('second innings', () => {
  it('sets the target and sends the other side in', () => {
    const s = firstInnings('1 . 2 . . .');
    expect(inn(s).battingTeam).toBe('AUS');
    expect(inn(s).target).toBe(4);
    expect(inn(s).number).toBe(2);
    expect(s.status).toBe('inProgress');
    expect([inn(s).strikerId, inn(s).nonStrikerId]).toEqual([A(1), A(2)]);
  });
  it('refuses to start without a break', () => {
    expect(() => startNextInnings(superOver())).toThrow();
  });
  it('a target reached mid-over ends the match at once', () => {
    const s = over(firstInnings('1 . 2 . . .'), E(3), '4');
    expect(s.status).toBe('finished');
    expect(inn(s).closeReason).toBe('target');
    expect(s.result!.summary).toBe('Australia won by 2 wickets');
    expect(s.result!.margin).toEqual({ wickets: 2 });
    expect(s.result!.winner).toBe('AUS');
  });
  it('wickets in hand count after a loss of wickets', () => {
    const s = over(firstInnings('1 . 2 . . .'), E(3), 'W:bowled 4');
    expect(s.result!.summary).toBe('Australia won by 1 wicket');
  });
  it('a last-ball win', () => {
    const s = over(firstInnings('1 . 2 . . .'), E(3), '. . . . . 4');
    expect(s.result!.kind).toBe('won');
    expect(s.result!.winner).toBe('AUS');
  });
  it('a last-ball tie', () => {
    const s = over(firstInnings('1 . 2 . . .'), E(3), '. . . . 1 2');
    expect(s.result).toMatchObject({ kind: 'tie', winner: null, summary: 'Match tied' });
  });
  it('a one-run defeat uses the singular', () => {
    const s = over(firstInnings('1 . 2 . . .'), E(3), '. . . . 1 1');
    expect(s.result!.summary).toBe('England won by 1 run');
    expect(s.result!.margin).toEqual({ runs: 1 });
  });
  it('a defeat when the chasing side is all out', () => {
    const s = over(firstInnings('4 . 2 . . .'), E(3), 'W:bowled W:bowled');
    expect(s.result!.summary).toBe('England won by 6 runs');
    expect(s.status).toBe('finished');
  });
  it('a wicket that falls with the scores level is not a tie until the innings ends', () => {
    const s = over(firstInnings('1 . 2 . . .'), E(3), '3 W:bowled');
    expect(s.result).toBeNull();
    expect(inn(s).runs).toBe(3);
  });
  it('applyBall is refused after the match', () => {
    const s = over(firstInnings('1 . 2 . . .'), E(3), '4');
    expect(() => applyBall(s, outcomeFor(oneDay(), '.', A(1)))).toThrow();
  });
  it('a 3-player side chasing is bowled out for a result', () => {
    const s = over(firstInnings('6 . . . . .'), E(3), 'W:bowled W:lbw');
    expect(s.result!.summary).toBe('England won by 6 runs');
  });
});

describe('player of the match', () => {
  it('goes to the best performer of the winning side', () => {
    // ENG score 5; AUS chase 6 with A(1) making them; A(3) took a wicket earlier.
    let s = over(superOver(), A(3), 'W:bowled 4 1 . . .');
    s = startNextInnings(s);
    s = over(s, E(3), '6');
    expect(s.result!.winner).toBe('AUS');
    // A(3): 25 for the wicket; A(1): 6 runs.
    expect(s.result!.playerOfMatchId).toBe(A(3));
  });
  it('is drawn from both sides on a tie', () => {
    const s = over(firstInnings('1 . 2 . . .'), E(3), '. . . . 1 2');
    expect([E(1), E(2), A(1), A(2), A(3), E(3)]).toContain(s.result!.playerOfMatchId);
  });
  it('is only for a finished match', () => {
    expect(play(superOver(), '1').result).toBeNull();
  });
});

describe('structure', () => {
  it('currentInnings returns the innings in play', () => {
    expect(currentInnings(firstInnings('1 . . . . .'))!.number).toBe(2);
  });
});
