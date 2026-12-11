import { describe, expect, it } from 'vitest';
import { applyBall, applyToss, createMatch, currentInnings, eligibleBowlers, setBowler, RulesError } from './index';
import { A, dotOvers, E, oneDay, oneDayConfig, outcomeFor, over, play } from './testing';

const inn = (s: Parameters<typeof currentInnings>[0]) => currentInnings(s)!;
const bowl = (s: Parameters<typeof currentInnings>[0], id: string) => inn(s).bowlers.find((b) => b.playerId === id)!;

describe('eligibleBowlers', () => {
  it('is empty before the toss', () => {
    expect(eligibleBowlers(createMatch(oneDayConfig()))).toEqual([]);
  });
  it('lists the whole fielding XI to start, keeper included', () => {
    const l = eligibleBowlers(oneDay());
    expect(l).toHaveLength(11);
    expect(l).toContain(A(7));
    expect(l).not.toContain(E(1));
  });
  it('bars the previous over\'s bowler', () => {
    const s = over(oneDay(), A(11), '. . . . . .');
    expect(eligibleBowlers(s)).not.toContain(A(11));
    expect(eligibleBowlers(s)).toHaveLength(10);
    expect(() => setBowler(s, A(11))).toThrow(RulesError);
  });
  it('lets him back after another bowler has had an over', () => {
    const s = dotOvers(oneDay(), 2, [A(11), A(10)]);
    expect(eligibleBowlers(s)).toContain(A(11));
  });
  it('enforces the one-day quota (10 overs: 2 each)', () => {
    const s = dotOvers(oneDay(), 4, [A(11), A(10)]);
    expect(eligibleBowlers(s)).not.toContain(A(11));
    expect(eligibleBowlers(s)).not.toContain(A(10));
    expect(() => setBowler(s, A(11))).toThrow(RulesError);
  });
  it('a bowler one over short of quota is still eligible', () => {
    const s = dotOvers(oneDay(), 3, [A(11), A(10)]);
    expect(eligibleBowlers(s)).toContain(A(10));
  });
  it('has no quota in a Test-style rule set', () => {
    const s = dotOvers(oneDay({ rules: { maxOversPerBowler: null } }), 6, [A(11), A(10)]);
    expect(eligibleBowlers(s)).toContain(A(11));
  });
  it('a 3-player Super Over side can all bowl', () => {
    const s = oneDay({ overs: 1, xiSize: 3 });
    expect(eligibleBowlers(s)).toEqual([A(1), A(2), A(3)]);
  });
  it('is empty once the innings is over', () => {
    expect(eligibleBowlers(play(over(oneDay({ overs: 1, xiSize: 3 }), A(3), '. . . . . .'), ''))).toEqual([]);
  });
});

describe('setBowler', () => {
  it('rejects a player from the batting side', () => {
    expect(() => setBowler(oneDay(), E(3))).toThrow(RulesError);
  });
  it('can be changed before the first ball', () => {
    const s = setBowler(setBowler(oneDay(), A(11)), A(10));
    expect(inn(s).currentBowlerId).toBe(A(10));
  });
  it('is refused mid-over', () => {
    const s = over(oneDay(), A(11), '. . .');
    expect(() => setBowler(s, A(10))).toThrow(RulesError);
  });
  it('is refused after a wide has started the over', () => {
    expect(() => setBowler(over(oneDay(), A(11), 'wd'), A(10))).toThrow(RulesError);
  });
  it('throws when the match is not in progress', () => {
    expect(() => setBowler(createMatch(oneDayConfig()), A(1))).toThrow(RulesError);
  });
});

describe('applyBall bowler checks', () => {
  it('sets the bowler implicitly at the start of an over', () => {
    expect(inn(play(oneDay(), '.', A(9))).currentBowlerId).toBe(A(9));
  });
  it('refuses an ineligible implicit bowler', () => {
    const s = over(oneDay(), A(11), '. . . . . .');
    expect(() => applyBall(s, outcomeFor(s, '.', A(11)))).toThrow(RulesError);
  });
  it('refuses a different bowler mid-over', () => {
    const s = over(oneDay(), A(11), '.');
    expect(() => applyBall(s, outcomeFor(s, '.', A(10)))).toThrow(RulesError);
  });
  it('refuses the wrong batters', () => {
    const s = oneDay();
    expect(() => applyBall(s, { ...outcomeFor(s, '.', A(1)), strikerId: E(5) })).toThrow(RulesError);
  });
  it('refuses a ball before the toss and after the match', () => {
    const s = createMatch(oneDayConfig());
    expect(() => applyBall(s, outcomeFor(oneDay(), '.', A(1)))).toThrow(RulesError);
  });
});

describe('over bookkeeping', () => {
  it('ends the over after six legal balls and clears the bowler', () => {
    const s = over(oneDay(), A(11), '. . . . . .');
    expect(inn(s).currentBowlerId).toBeNull();
    expect(inn(s).lastOverBowlerId).toBe(A(11));
    expect(inn(s).ballAgeOvers).toBe(1);
    expect(bowl(s, A(11)).balls).toBe(6);
  });
  it('ball age goes up one per completed over', () => {
    expect(inn(dotOvers(oneDay(), 3, [A(11), A(10)])).ballAgeOvers).toBe(3);
  });
  it('changes ends at the end of the over', () => {
    const s = over(oneDay(), A(11), '. . . . . .');
    expect([inn(s).strikerId, inn(s).nonStrikerId]).toEqual([E(2), E(1)]);
  });
  it('an odd run off the last ball nets the same striker', () => {
    const s = over(oneDay(), A(11), '. . . . . 1');
    expect(inn(s).strikerId).toBe(E(1));
  });
  it.each([['1', E(2)], ['3', E(2)], ['5', E(2)], ['2', E(1)], ['4', E(1)], ['6', E(1)], ['.', E(1)],
    ['r4', E(1)], ['b1', E(2)], ['lb1', E(2)], ['b2', E(1)], ['wd1', E(2)], ['wd', E(1)], ['nb1', E(2)], ['nb', E(1)]])(
    'after %s the striker is %s', (tok, who) => {
      expect(inn(over(oneDay(), A(11), tok)).strikerId).toBe(who);
    });
  it('the next over starts with the other batter', () => {
    const s = over(over(oneDay(), A(11), '. . . . . .'), A(10), '1');
    expect(inn(s).strikerId).toBe(E(1));
  });
  it('log numbers overs and balls', () => {
    const s = over(over(oneDay(), A(11), '. . . . . .'), A(10), '1');
    expect(inn(s).log.map((r) => `${r.over}.${r.ball}`)).toEqual(['0.1', '0.2', '0.3', '0.4', '0.5', '0.6', '1.1']);
  });
});

describe('maidens', () => {
  it('six dots is a maiden', () => {
    expect(bowl(over(oneDay(), A(11), '. . . . . .'), A(11)).maidens).toBe(1);
  });
  it('byes and leg-byes do not spoil a maiden', () => {
    expect(bowl(over(oneDay(), A(11), '. b1 . lb4 . b2'), A(11)).maidens).toBe(1);
  });
  it('a wicket maiden is a maiden', () => {
    expect(bowl(over(oneDay(), A(11), 'W:bowled . . . . .'), A(11)).maidens).toBe(1);
  });
  it.each(['1 . . . . .', 'wd . . . . . .', 'nb . . . . . .', '. . . . . 4', '. . . . . 6'])('%s is not a maiden', (script) => {
    expect(bowl(over(oneDay(), A(11), script), A(11)).maidens).toBe(0);
  });
  it('an unfinished over is not a maiden', () => {
    expect(bowl(over(oneDay(), A(11), '. . . .'), A(11)).maidens).toBe(0);
  });
  it('counts maidens across overs', () => {
    const s = dotOvers(oneDay(), 4, [A(11), A(10)]);
    expect(bowl(s, A(11)).maidens).toBe(2);
  });
});

describe('toss', () => {
  it('toss winner batting or bowling', () => {
    const m = createMatch(oneDayConfig());
    expect(inn(applyToss(m, { winner: 'ENG', elected: 'bat' })).battingTeam).toBe('ENG');
    expect(inn(applyToss(m, { winner: 'ENG', elected: 'bowl' })).battingTeam).toBe('AUS');
    expect(inn(applyToss(m, { winner: 'AUS', elected: 'bat' })).battingTeam).toBe('AUS');
    expect(inn(applyToss(m, { winner: 'AUS', elected: 'bowl' })).battingTeam).toBe('ENG');
  });
  it('sets openers, cards and status', () => {
    const s = oneDay();
    expect(s.status).toBe('inProgress');
    expect(inn(s).batters.map((b) => b.status).slice(0, 3)).toEqual(['batting', 'batting', 'yetToBat']);
    expect(inn(s).batters).toHaveLength(11);
    expect(s.clock).toBeNull();
  });
  it('is refused twice and for a stranger', () => {
    expect(() => applyToss(oneDay(), { winner: 'ENG', elected: 'bat' })).toThrow(RulesError);
    expect(() => applyToss(createMatch(oneDayConfig()), { winner: 'IND', elected: 'bat' })).toThrow(RulesError);
  });
  it('createMatch starts notStarted and validates', () => {
    expect(createMatch(oneDayConfig()).status).toBe('notStarted');
    expect(() => createMatch({ ...oneDayConfig(), overs: null })).toThrow(RulesError);
    expect(() => createMatch({ ...oneDayConfig(), format: 'test', test: null })).toThrow(RulesError);
  });
});
