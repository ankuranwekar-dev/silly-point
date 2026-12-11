import { describe, expect, it } from 'vitest';
import type { DismissalKind } from '../../core';
import { applyBall, currentInnings, isFreeHit, setNextBatter } from './index';
import { A, E, oneDay, outcomeFor, over, play } from './testing';

const inn = (s: Parameters<typeof currentInnings>[0]) => currentInnings(s)!;
const card = (s: Parameters<typeof currentInnings>[0], id: string) => inn(s).batters.find((b) => b.playerId === id)!;
const KINDS: DismissalKind[] = ['bowled', 'caught', 'lbw', 'stumped', 'hitWicket', 'runOut'];

type Ctx = 'legal' | 'wide' | 'noBall' | 'freeHit';
/** Does the dismissal stand in this context? */
const STANDS: Record<Ctx, Record<DismissalKind, boolean>> = {
  legal: { bowled: true, caught: true, lbw: true, stumped: true, hitWicket: true, runOut: true },
  wide: { bowled: false, caught: false, lbw: false, stumped: true, hitWicket: true, runOut: true },
  noBall: { bowled: false, caught: false, lbw: false, stumped: false, hitWicket: false, runOut: true },
  freeHit: { bowled: false, caught: false, lbw: false, stumped: false, hitWicket: false, runOut: true },
};

function dismissAt(ctx: Ctx, kind: DismissalKind) {
  const base = ctx === 'freeHit' ? over(oneDay(), A(11), 'nb') : oneDay();
  const prefix = ctx === 'wide' ? 'wd' : ctx === 'noBall' ? 'nb' : '';
  const token = `${prefix}/W:${kind}`.replace(/^\//, '');
  return ctx === 'freeHit' ? play(base, `${'.'}/W:${kind}`) : over(base, A(11), token || `W:${kind}`);
}

describe('which dismissals stand', () => {
  for (const ctx of ['legal', 'wide', 'noBall', 'freeHit'] as Ctx[]) {
    it.each(KINDS)(`${ctx}: %s`, (kind) => {
      const s = dismissAt(ctx, kind);
      expect(inn(s).wickets).toBe(STANDS[ctx][kind] ? 1 : 0);
      expect(card(s, E(1)).status).toBe(STANDS[ctx][kind] ? 'out' : 'batting');
    });
  }
  it('a dismissal that does not stand is not logged as a wicket', () => {
    const s = over(oneDay(), A(11), 'nb/W:bowled');
    expect(inn(s).log[0]!.outcome.wicket).toBeNull();
    expect(inn(s).fallOfWickets).toHaveLength(0);
  });
  it('runs still count when the dismissal does not stand', () => {
    expect(inn(over(oneDay(), A(11), 'nb2/W:bowled')).runs).toBe(3);
    expect(inn(over(oneDay(), A(11), 'wd2/W:caught')).runs).toBe(3);
    expect(inn(play(over(oneDay(), A(11), 'nb'), '2/W:lbw')).runs).toBe(3);
  });
  it('a run out off a no-ball stands, and the no-ball still counts', () => {
    const s = over(oneDay(), A(11), 'nb1/W:runOut>bat');
    expect(inn(s).wickets).toBe(1);
    expect(inn(s).runs).toBe(2);
    expect(inn(s).extras.noBalls).toBe(1);
  });
  it('a stumping off a wide stands, with the wide scored and no ball faced', () => {
    const s = over(oneDay(), A(11), 'wd/W:stumped(AUS-07)');
    expect(inn(s).wickets).toBe(1);
    expect(inn(s).extras.wides).toBe(1);
    expect(card(s, E(1)).balls).toBe(0);
    expect(inn(s).balls).toBe(0);
    expect(card(s, E(1)).dismissal).toEqual({ kind: 'stumped', bowlerId: A(11), fielderId: A(7) });
  });
  it('hit wicket off a wide stands', () => {
    expect(inn(over(oneDay(), A(11), 'wd/W:hitWicket')).wickets).toBe(1);
  });
});

describe('free hit', () => {
  it('is set by a no-ball and used up by a legal ball', () => {
    let s = over(oneDay(), A(11), 'nb');
    expect(isFreeHit(s)).toBe(true);
    s = play(s, '.');
    expect(isFreeHit(s)).toBe(false);
  });
  it.each(['nb wd', 'nb nb', 'nb wd wd nb', 'wd nb wd'])('carries through extras: %s', (script) => {
    expect(isFreeHit(over(oneDay(), A(11), script))).toBe(true);
  });
  it('a lone wide does not give a free hit', () => {
    expect(isFreeHit(over(oneDay(), A(11), 'wd'))).toBe(false);
  });
  it('is off when the rule is off', () => {
    expect(isFreeHit(over(oneDay({ rules: { freeHit: false } }), A(11), 'nb'))).toBe(false);
  });
  it('a wicket on the free hit does not stand but the next ball is normal', () => {
    const s = over(oneDay(), A(11), 'nb .');
    expect(play(s, 'W:bowled').innings[0]!.wickets).toBe(1);
  });
});

describe('bowler credit and records', () => {
  it.each(['bowled', 'caught', 'lbw', 'stumped', 'hitWicket'] as const)('%s is the bowler\'s wicket', (kind) => {
    const s = over(oneDay(), A(11), `W:${kind}(AUS-05)`);
    expect(inn(s).bowlers[0]!.wickets).toBe(1);
    expect(card(s, E(1)).dismissal).toEqual({ kind, bowlerId: A(11), fielderId: A(5) });
  });
  it('a run out is not the bowler\'s wicket', () => {
    const s = over(oneDay(), A(11), 'W:runOut>bat(AUS-03)');
    expect(inn(s).bowlers[0]!.wickets).toBe(0);
    expect(card(s, E(1)).dismissal).toEqual({ kind: 'runOut', bowlerId: null, fielderId: A(3) });
  });
  it('records the fall of wicket and ends the partnership', () => {
    const s = over(oneDay(), A(11), '1 4 W:bowled');
    expect(inn(s).fallOfWickets).toEqual([{ wicket: 1, runs: 5, playerOutId: E(2), balls: 3 }]);
    expect(inn(s).partnerships.map((p) => [p.wicket, p.runs, p.balls])).toEqual([[1, 5, 3], [2, 0, 0]]);
    expect(inn(s).partnerships[1]).toMatchObject({ batterA: E(1), batterB: E(3) });
  });
  it('brings in the batters in order', () => {
    const s = over(oneDay(), A(11), 'W:bowled W:bowled');
    expect(inn(s).strikerId).toBe(E(4));
    expect(card(s, E(3)).status).toBe('out');
    expect(card(s, E(5)).status).toBe('yetToBat');
  });
  it('the dismissed batter faced the ball', () => {
    expect(card(over(oneDay(), A(11), 'W:lbw'), E(1)).balls).toBe(1);
  });
});

describe('setNextBatter', () => {
  it('lets the captain pick who comes in until a ball is faced', () => {
    let s = over(oneDay(), A(11), 'W:bowled');
    s = setNextBatter(s, E(8));
    expect(inn(s).strikerId).toBe(E(8));
    expect(card(s, E(3)).status).toBe('yetToBat');
    expect(card(s, E(8)).status).toBe('batting');
    expect(inn(s).partnerships[1]!.batterB).toBe(E(8));
    s = play(s, 'W:bowled');
    expect(inn(s).strikerId).toBe(E(3));
  });
  it('throws once the newcomer has faced, or for a batter already in', () => {
    const s = over(oneDay(), A(11), 'W:bowled .');
    expect(() => setNextBatter(s, E(8))).toThrow();
    expect(() => setNextBatter(over(oneDay(), A(11), 'W:bowled'), E(2))).toThrow();
  });
  it('throws before any wicket', () => {
    expect(() => setNextBatter(oneDay(), E(8))).toThrow();
  });
});

describe('strike after a wicket', () => {
  it('after a catch the new batter takes strike, even if the batters crossed', () => {
    const s = over(oneDay(), A(11), '1/W:caught');
    expect([inn(s).strikerId, inn(s).nonStrikerId]).toEqual([E(3), E(2)]);
  });
  it('after bowled the new batter faces', () => {
    const s = over(oneDay(), A(11), 'W:bowled');
    expect([inn(s).strikerId, inn(s).nonStrikerId]).toEqual([E(3), E(2)]);
  });
  it('a catch off the last ball: new batter takes strike, then ends change', () => {
    const s = over(oneDay(), A(11), '. . . . . W:caught');
    expect([inn(s).strikerId, inn(s).nonStrikerId]).toEqual([E(2), E(3)]);
  });
  it.each([
    ['striker out at the batting end', 'W:runOut>bat', E(3), E(2)],
    ['striker out at the bowler\'s end', 'W:runOut>bowl', E(2), E(3)],
    ['non-striker out at his own end', 'W:runOut>bowl*', E(1), E(3)],
    ['non-striker out at the striker\'s end', 'W:runOut>bat*', E(3), E(1)],
    ['unknown end, striker out', 'W:runOut', E(3), E(2)],
    ['unknown end, non-striker out', 'W:runOut*', E(1), E(3)],
    ['one run then the striker out, unknown end', '1/W:runOut', E(2), E(3)],
    ['one run then the non-striker out, unknown end', '1/W:runOut*', E(3), E(1)],
    ['one run, then run out at the batting end', '1/W:runOut>bat', E(3), E(2)],
    ['one run, then run out at the bowling end', '1/W:runOut>bowl', E(2), E(3)],
  ])('run out: %s', (_n, tok, striker, non) => {
    const s = over(oneDay(), A(11), tok);
    expect([inn(s).strikerId, inn(s).nonStrikerId]).toEqual([striker, non]);
  });
  it('a run out on the last ball also changes ends at the over', () => {
    const s = over(oneDay(), A(11), '. . . . . W:runOut>bat');
    expect([inn(s).strikerId, inn(s).nonStrikerId]).toEqual([E(2), E(3)]);
  });
  it('rejects a bowled that dismisses the non-striker', () => {
    const s = oneDay();
    const o = outcomeFor(s, 'W:bowled*', A(11));
    expect(() => applyBall(s, o)).toThrow();
  });
});
