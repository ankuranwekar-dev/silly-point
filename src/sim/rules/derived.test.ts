import { describe, expect, it } from 'vitest';
import {
  ballsRemaining, currentInnings, fieldingRestriction, isFreeHit, oversText, requiredRate, runRate, runsNeeded,
  scorecard, situationText, startNextInnings,
} from './index';
import { A, dotOvers, E, oneDay, over, play, testMatch } from './testing';

describe('oversText', () => {
  it.each([[0, '0.0'], [1, '0.1'], [5, '0.5'], [6, '1.0'], [75, '12.3'], [300, '50.0']])('%i balls = %s', (b, t) => {
    expect(oversText(b)).toBe(t);
  });
});

/** ENG make 36 in a 2-over, 3-a-side match, then the innings ends. */
const firstTwoOvers = () => over(over(oneDay({ overs: 2, xiSize: 3 }), A(3), '6 6 6 6 6 6'), A(2), '. . . . . .');

describe('rates and counts', () => {
  const chase = () => {
    const s = startNextInnings(firstTwoOvers());
    return over(s, E(3), '4 4 4 4 4 4');
  };
  it('run rate', () => {
    expect(runRate(currentInnings(chase())!)).toBe(24);
    expect(runRate(currentInnings(oneDay())!)).toBe(0);
    expect(runRate(currentInnings(over(oneDay(), A(11), '1 2 . .'))!)).toBe(4.5);
  });
  it('runs needed, balls remaining and required rate', () => {
    const s = chase();
    expect(runsNeeded(s)).toBe(13);
    expect(ballsRemaining(s)).toBe(6);
    expect(requiredRate(s)).toBe(13);
  });
  it('are null when not chasing', () => {
    const s = oneDay();
    expect(runsNeeded(s)).toBeNull();
    expect(requiredRate(s)).toBeNull();
    expect(ballsRemaining(s)).toBe(60);
  });
  it('are null for Tests', () => {
    expect(ballsRemaining(testMatch())).toBeNull();
  });
  it('situation text for a chase', () => {
    expect(situationText(chase())).toBe('Australia need 13 runs from 6 balls');
  });
  it('situation text between one-day innings and first innings', () => {
    const s = firstTwoOvers();
    expect(situationText(s)).toBe('Australia need 37 runs from 12 balls');
    expect(situationText(over(oneDay(), A(11), '4 1'))).toBe('England are 5/0 after 0.2 overs');
  });
  it('situation text singular and finished', () => {
    const s = over(over(startNextInnings(firstTwoOvers()), E(3), '6 6 6 6 6 6'), E(2), '1');
    expect(situationText(s)).toBe('Australia won by 2 wickets');
  });
  it('isFreeHit is false before the toss-less state', () => {
    expect(isFreeHit(oneDay())).toBe(false);
  });
});

describe('fieldingRestriction', () => {
  /** State with `overs` completed overs of dots. */
  const at = (matchOvers: number, done: number) =>
    dotOvers(oneDay({ overs: matchOvers, rules: { maxOversPerBowler: null } }), done, [A(11), A(10)]);
  it.each([
    [50, 0, 2, 'powerplay'], [50, 9, 2, 'powerplay'], [50, 10, 4, 'middle'], [50, 39, 4, 'middle'],
    [50, 40, 5, 'death'], [50, 49, 5, 'death'],
    [40, 7, 2, 'powerplay'], [40, 8, 4, 'middle'], [40, 32, 5, 'death'],
    [20, 0, 2, 'powerplay'], [20, 5, 2, 'powerplay'], [20, 6, 5, 'afterPowerplay'], [20, 19, 5, 'afterPowerplay'],
    [10, 2, 2, 'powerplay'], [10, 3, 5, 'afterPowerplay'],
    [5, 1, 2, 'powerplay'], [5, 2, 5, 'afterPowerplay'],
  ])('%i-over match, %i overs done: %i outside (%s)', (m, done, max, phase) => {
    expect(fieldingRestriction(at(m, done))).toEqual({ maxOutsideCircle: max, phase });
  });
  it('is mid-over aware: still the same over', () => {
    const s = over(at(20, 5), A(9), '. . .');
    expect(fieldingRestriction(s).phase).toBe('powerplay');
  });
  it('is off for Tests and when the rule is off', () => {
    expect(fieldingRestriction(testMatch()).phase).toBe('none');
    expect(fieldingRestriction(oneDay({ rules: { fieldingRestrictions: false } })).maxOutsideCircle).toBe(9);
  });
});

describe('scorecard', () => {
  const names: Record<string, string> = {
    [E(1)]: 'Hale', [E(2)]: 'Brook', [E(3)]: 'Marsh', [E(4)]: 'Dunn', [A(11)]: 'Jones', [A(5)]: 'Smith', [A(7)]: 'Keeper', [A(10)]: 'Spinner',
  };
  const card = () => scorecard(over(oneDay(), A(11), '1 4 W:caught(AUS-05) . 6 W:lbw'), 0, names);

  it('batter rows with dismissal text', () => {
    const c = card();
    expect(c.batters.map((b) => [b.name, b.dismissal, b.runs, b.balls])).toEqual([
      ['Hale', 'not out', 1, 1], ['Brook', 'c Smith b Jones', 4, 2], ['Marsh', 'lbw b Jones', 6, 3], ['Dunn', 'not out', 0, 0],
    ]);
    expect(c.batters[2]!.sixes).toBe(1);
    expect(c.batters[0]!.strikeRate).toBe(100);
    expect(c.batters[3]!.strikeRate).toBeNull();
  });
  it('total, fall of wickets and bowlers', () => {
    const c = card();
    expect(c.total.text).toBe('11/2 (1.0 ov)');
    expect(c.fallOfWickets).toBe('1-5 (Brook, 0.3 ov), 2-11 (Marsh, 1.0 ov)');
    expect(c.bowlers).toEqual([{
      playerId: A(11), name: 'Jones', overs: '1.0', maidens: 0, runs: 11, wickets: 2, wides: 0, noBalls: 0, economy: 11,
    }]);
    expect(c.didNotBat).toHaveLength(7);
  });
  it('extras text', () => {
    const c = scorecard(over(oneDay(), A(11), 'wd wd nb b1 lb2 .'), 0);
    expect(c.extras.text).toBe('6 (b 1, lb 2, w 2, nb 1)');
    expect(c.extras.total).toBe(6);
  });
  it('no extras', () => {
    expect(scorecard(oneDay(), 0).extras.text).toBe('0 (0)');
  });
  it.each([
    ['W:bowled', 'b Jones'],
    ['W:lbw', 'lbw b Jones'],
    ['W:hitWicket', 'hit wicket b Jones'],
    ['W:caught(AUS-05)', 'c Smith b Jones'],
    ['W:caught(AUS-11)', 'c & b Jones'],
    ['W:stumped(AUS-07)', 'st †Keeper b Jones'],
    ['W:runOut>bat(AUS-05)', 'run out (Smith)'],
    ['W:runOut>bat', 'run out'],
  ])('dismissal text for %s', (tok, text) => {
    expect(scorecard(over(oneDay(), A(11), tok), 0, names).batters[0]!.dismissal).toBe(text);
  });
  it('uses ids when no names are given and accepts a lookup function', () => {
    const s = over(oneDay(), A(11), 'W:bowled');
    expect(scorecard(s, 0).batters[0]!.dismissal).toBe('b AUS-11');
    expect(scorecard(s, 0, (id) => id.toLowerCase()).batters[0]!.dismissal).toBe('b aus-11');
  });
  it('economy and maidens', () => {
    const c = scorecard(dotOvers(oneDay(), 1, [A(11)]), 0);
    expect(c.bowlers[0]).toMatchObject({ overs: '1.0', maidens: 1, economy: 0 });
  });
  it('throws for a missing innings', () => {
    expect(() => scorecard(oneDay(), 3)).toThrow();
  });
  it('still shows a batter yet to play as did not bat only', () => {
    expect(play(oneDay(), '').innings[0]!.batters[5]!.status).toBe('yetToBat');
  });
});
