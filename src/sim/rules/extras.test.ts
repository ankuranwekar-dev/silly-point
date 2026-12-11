import { describe, expect, it } from 'vitest';
import { applyBall, currentInnings } from './index';
import { A, E, oneDay, outcomeFor, over, play } from './testing';

const inn = (s: Parameters<typeof currentInnings>[0]) => currentInnings(s)!;
const card = (s: Parameters<typeof currentInnings>[0], id: string) => inn(s).batters.find((b) => b.playerId === id)!;
const bowl = (s: Parameters<typeof currentInnings>[0], id: string) => inn(s).bowlers.find((b) => b.playerId === id)!;

describe('wides', () => {
  it.each([
    ['wd', 1], ['wd1', 2], ['wd2', 3], ['wd3', 4], ['wd4', 5], ['wd5', 6],
  ])('%s scores %i, all as wides, charged to the bowler', (tok, total) => {
    const s = over(oneDay(), A(11), tok);
    expect(inn(s).runs).toBe(total);
    expect(inn(s).extras.wides).toBe(total);
    expect(bowl(s, A(11)).runs).toBe(total);
    expect(bowl(s, A(11)).wides).toBe(1);
  });
  it('a wide to the rope with six flagged is still 5', () => {
    const s = oneDay();
    const o = { ...outcomeFor(s, 'wd4', A(11)), boundary: 6 as const };
    expect(inn(applyBall(s, o)).runs).toBe(5);
  });
  it('is not a ball of the over and the batter does not face it', () => {
    const s = over(oneDay(), A(11), 'wd');
    expect(inn(s).balls).toBe(0);
    expect(bowl(s, A(11)).balls).toBe(0);
    expect(card(s, E(1)).balls).toBe(0);
  });
  it('does not complete an over until six legal balls', () => {
    const s = over(oneDay(), A(11), 'wd wd . . . . . .');
    expect(inn(s).log).toHaveLength(8);
    expect(inn(s).balls).toBe(6);
    expect(inn(s).lastOverBowlerId).toBe(A(11));
  });
  it('repeats the ball number in the log', () => {
    const s = over(oneDay(), A(11), 'wd nb . ');
    expect(inn(s).log.map((r) => [r.over, r.ball, r.legal])).toEqual([[0, 1, false], [0, 1, false], [0, 1, true]]);
  });
  it('an odd number of runs run on a wide swaps the batters', () => {
    expect(inn(over(oneDay(), A(11), 'wd1')).strikerId).toBe(E(2));
    expect(inn(over(oneDay(), A(11), 'wd2')).strikerId).toBe(E(1));
    expect(inn(over(oneDay(), A(11), 'wd')).strikerId).toBe(E(1));
  });
  it('wide runs are not credited to the batter', () => {
    expect(card(over(oneDay(), A(11), 'wd4'), E(1)).runs).toBe(0);
  });
});

describe('no-balls', () => {
  it('a bare no-ball is one run and the batter faces it', () => {
    const s = over(oneDay(), A(11), 'nb');
    expect(inn(s).runs).toBe(1);
    expect(inn(s).extras.noBalls).toBe(1);
    expect(card(s, E(1)).balls).toBe(1);
    expect(inn(s).balls).toBe(0);
    expect(bowl(s, A(11)).runs).toBe(1);
    expect(bowl(s, A(11)).noBalls).toBe(1);
  });
  it.each([['nb1', 2, 1], ['nb2', 3, 2], ['nb3', 4, 3], ['nb4', 5, 4], ['nb6', 7, 6]])(
    '%s: total %i, %i to the bat', (tok, total, bat) => {
      const s = over(oneDay(), A(11), tok);
      expect(inn(s).runs).toBe(total);
      expect(inn(s).extras.noBalls).toBe(1);
      expect(card(s, E(1)).runs + card(s, E(2)).runs).toBe(bat);
      expect(bowl(s, A(11)).runs).toBe(total);
    });
  it('records fours and sixes off a no-ball', () => {
    expect(card(over(oneDay(), A(11), 'nb4'), E(1)).fours).toBe(1);
    expect(card(over(oneDay(), A(11), 'nb6'), E(1)).sixes).toBe(1);
  });
  it('byes off a no-ball are byes, with only the penalty on the bowler', () => {
    const s = over(oneDay(), A(11), 'nb:b2');
    expect(inn(s).runs).toBe(3);
    expect(inn(s).extras).toEqual({ wides: 0, noBalls: 1, byes: 2, legByes: 0 });
    expect(bowl(s, A(11)).runs).toBe(1);
    expect(card(s, E(1)).runs).toBe(0);
  });
  it('leg-byes off a no-ball are leg-byes', () => {
    const s = over(oneDay(), A(11), 'nb:lb1');
    expect(inn(s).extras).toEqual({ wides: 0, noBalls: 1, byes: 0, legByes: 1 });
    expect(inn(s).strikerId).toBe(E(2));
  });
  it('four byes off a no-ball is 5', () => {
    const s = over(oneDay(), A(11), 'nb:b4');
    expect(inn(s).runs).toBe(5);
    expect(inn(s).extras.byes).toBe(4);
  });
});

describe('byes and leg-byes', () => {
  it.each([['b1', 'byes', 1], ['b2', 'byes', 2], ['b4', 'byes', 4], ['lb1', 'legByes', 1], ['lb4', 'legByes', 4]] as const)(
    '%s is %i %s, not the bowler\'s', (tok, key, n) => {
      const s = over(oneDay(), A(11), tok);
      expect(inn(s).extras[key]).toBe(n);
      expect(inn(s).runs).toBe(n);
      expect(bowl(s, A(11)).runs).toBe(0);
      expect(card(s, E(1)).runs).toBe(0);
      expect(inn(s).balls).toBe(1);
    });
  it('the batter still faces a bye', () => {
    expect(card(over(oneDay(), A(11), 'b1'), E(1)).balls).toBe(1);
  });
  it('a six flag on byes is capped at four', () => {
    const s = oneDay();
    const o = { ...outcomeFor(s, 'b4', A(11)), boundary: 6 as const };
    expect(inn(applyBall(s, o)).runs).toBe(4);
  });
});

describe('boundaries', () => {
  it('a four and a six go to the striker', () => {
    const s = over(oneDay(), A(11), '4 6');
    expect(card(s, E(1)).runs).toBe(10);
    expect(card(s, E(1)).fours).toBe(1);
    expect(card(s, E(1)).sixes).toBe(1);
  });
  it('four runs run are not a four', () => {
    const s = over(oneDay(), A(11), 'r4');
    expect(inn(s).runs).toBe(4);
    expect(card(s, E(1)).fours).toBe(0);
  });
  it('a boundary after completed runs scores the allowance and swaps for the odd run', () => {
    const s = oneDay();
    const o = { ...outcomeFor(s, '4', A(11)), completedRuns: 1 };
    const t = applyBall(s, o);
    expect(inn(t).runs).toBe(4);
    expect(inn(t).strikerId).toBe(E(2));
  });
  it('more runs completed than the allowance count in full', () => {
    const s = oneDay();
    const o = { ...outcomeFor(s, '4', A(11)), completedRuns: 5 };
    const t = applyBall(s, o);
    expect(inn(t).runs).toBe(5);
    expect(card(t, E(1)).fours).toBe(0);
  });
});

describe('runs killed by a dismissal', () => {
  it('runs on a caught ball do not count', () => {
    const s = over(oneDay(), A(11), '2/W:caught');
    expect(inn(s).runs).toBe(0);
  });
  it('a stumping off a wide leaves only the wide', () => {
    const s = over(oneDay(), A(11), 'wd2/W:stumped');
    expect(inn(s).runs).toBe(1);
    expect(inn(s).wickets).toBe(1);
  });
  it('runs completed before a run out count', () => {
    const s = over(oneDay(), A(11), '2/W:runOut>bat');
    expect(inn(s).runs).toBe(2);
    expect(card(s, E(1)).runs).toBe(2);
  });
});

describe('sequence and partnerships', () => {
  it('sequence counts every delivery', () => {
    expect(over(oneDay(), A(11), 'wd nb . 1').sequence).toBe(4);
  });
  it('partnership counts extras and legal balls', () => {
    const s = over(oneDay(), A(11), '1 wd 2 b1');
    const p = inn(s).partnerships[0]!;
    expect([p.runs, p.balls]).toEqual([5, 3]);
  });
});

describe('play helper', () => {
  it('rejects bad tokens', () => {
    expect(() => play(oneDay(), 'zz')).toThrow();
  });
});
