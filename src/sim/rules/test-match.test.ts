import { describe, expect, it } from 'vitest';
import type { MatchState, TestLength } from '../../core';
import {
  advanceClock, applyBall, canEnforceFollowOn, currentInnings, declare, endOfSessionPending, enforceFollowOn,
  newBallAvailable, startNextInnings, takeNewBall, RulesError, situationText, matchBallsRemaining, timeIsUp,
} from './index';
import { A, dotOvers, E, oneDay, outcomeFor, over, play, testMatch, TINY_TEST } from './testing';

const inn = (s: MatchState, i = s.current) => s.innings[i]!;
const three = (test: TestLength = TINY_TEST) => testMatch({ test, xiSize: 3 });
/** ENG 24 all out in one over (3-a-side: two wickets finish a side). */
const eng24 = () => over(three(), A(3), '6 6 6 6 W:bowled W:bowled');
/** Starts the next innings, then plays a script in it. */
const nx = (s: MatchState, bowler: string, script: string) => over(startNextInnings(s), bowler, script);
/** ENG 24, AUS 0: the interval before innings 3. */
const after2 = () => nx(eng24(), E(3), 'W:bowled W:bowled');


describe('clock', () => {
  it('starts on day 1, session 1', () => {
    expect(three().clock).toEqual({ day: 1, session: 1, ballsToday: 0 });
  });
  it('counts legal balls only', () => {
    expect(over(three(), A(3), 'wd nb . ').clock!.ballsToday).toBe(1);
  });
  it('a session ends after a third of the day, between overs', () => {
    const s = dotOvers(three(), 2, [A(3), A(2)]);
    expect(endOfSessionPending(s)).toBe(true);
    expect(() => applyBall(s, outcomeFor(s, '.', A(1)))).toThrow(RulesError);
  });
  it('waits for the end of the over', () => {
    const s = testMatch({ test: { ...TINY_TEST, oversPerDay: 5 }, xiSize: 3 });
    const t = dotOvers(s, 1, [A(3)]);
    expect(endOfSessionPending(over(t, A(2), '. . . .'))).toBe(false); // 10 balls into the day
    expect(endOfSessionPending(over(t, A(2), '. . . . . .'))).toBe(true);
  });
  it('advanceClock moves through the sessions and the next day', () => {
    let s = advanceClock(dotOvers(three(), 2, [A(3), A(2)]));
    expect(s.clock).toEqual({ day: 1, session: 2, ballsToday: 12 });
    expect(endOfSessionPending(s)).toBe(false);
    s = advanceClock(dotOvers(s, 2, [A(3), A(2)]));
    expect(s.clock!.session).toBe(3);
    s = advanceClock(dotOvers(s, 2, [A(3), A(2)]));
    expect(s.clock).toEqual({ day: 2, session: 1, ballsToday: 0 });
  });
  it('advanceClock throws when nothing is pending', () => {
    expect(() => advanceClock(three())).toThrow(RulesError);
  });
  it('a drawn match when the last day runs out', () => {
    const tiny: TestLength = { days: 1, oversPerDay: 3, followOnMargin: 20, newBallOvers: 3 };
    let s = advanceClock(dotOvers(three(tiny), 1, [A(3)]));
    s = advanceClock(over(s, A(2), '. . . . . .'));
    s = over(s, A(3), '. . . . . .');
    expect(s.status).toBe('finished');
    expect(s.result).toMatchObject({ kind: 'draw', summary: 'Match drawn' });
    expect(inn(s).closeReason).toBe('time');
    expect(matchBallsRemaining(s)).toBe(0);
  });
  it('a draw is called when an innings ends on the last ball of the match', () => {
    const tiny: TestLength = { days: 1, oversPerDay: 1, followOnMargin: 20, newBallOvers: 3 };
    const s = over(three(tiny), A(3), '. . . . W:bowled W:bowled');
    expect(s.result!.kind).toBe('draw');
  });
  it('has no clock in one-day', () => {
    expect(timeIsUp(three())).toBe(false);
  });
});

describe('follow-on', () => {
  it('can be enforced with a big enough lead', () => {
    expect(after2().status).toBe('inningsBreak');
    const s = eng24();
    expect(canEnforceFollowOn(s)).toBe(false);
    expect(canEnforceFollowOn(nx(s, E(3), 'W:bowled W:bowled'))).toBe(true);
  });
  it('cannot with a small lead', () => {
    let s = over(three(), A(3), '4 4 4 W:bowled W:bowled');
    s = nx(s, E(3), '2 W:bowled W:bowled');
    expect(inn(s, 0).runs - inn(s, 1).runs).toBe(10);
    expect(canEnforceFollowOn(s)).toBe(false);
    expect(() => enforceFollowOn(s, true)).toThrow(RulesError);
  });
  it('is not available before innings 2 is over', () => {
    expect(canEnforceFollowOn(three())).toBe(false);
    expect(() => enforceFollowOn(three(), false)).toThrow(RulesError);
  });
  it('enforced: the side that batted second bats again', () => {
    const s = startNextInnings(enforceFollowOn(after2(), true));
    expect(inn(s).number).toBe(3);
    expect(inn(s).battingTeam).toBe('AUS');
    expect(inn(s).followOn).toBe(true);
  });
  it('declined: the first side bats again', () => {
    const s = startNextInnings(enforceFollowOn(after2(), false));
    expect(inn(s).battingTeam).toBe('ENG');
    expect(inn(s).followOn).toBe(false);
  });
  it('not deciding is declining', () => {
    expect(inn(startNextInnings(after2())).battingTeam).toBe('ENG');
  });
  it('an innings defeat after the follow-on', () => {
    let s = startNextInnings(enforceFollowOn(after2(), true));
    s = over(s, E(2), '2 W:bowled W:bowled');
    expect(s.status).toBe('finished');
    expect(s.result!.summary).toBe('England won by an innings and 22 runs');
    expect(s.result!.margin).toEqual({ innings: true, runs: 22 });
    expect(s.result!.winner).toBe('ENG');
  });
  it('an innings defeat with no deficit left is still an innings win', () => {
    const s = over(startNextInnings(enforceFollowOn(after2(), true)), E(2), 'W:bowled W:bowled');
    expect(s.result!.summary).toBe('England won by an innings and 24 runs');
  });
  it('after the follow-on the side batting twice can pass the deficit and set a target', () => {
    let s = startNextInnings(enforceFollowOn(after2(), true));
    s = over(s, E(2), '6 6 6 6 6 W:bowled'); // AUS 30
    s = over(s, E(3), 'W:bowled');
    expect(s.status).toBe('inningsBreak');
    s = startNextInnings(s);
    expect(inn(s).number).toBe(4);
    expect(inn(s).battingTeam).toBe('ENG');
    expect(inn(s).target).toBe(30 - 24 + 1);
  });
  it('an innings defeat for the side that batted first when it fails to pass the other side', () => {
    let s = over(three(), A(3), 'W:bowled W:bowled');
    s = nx(s, E(3), '6 6 6 6 W:bowled W:bowled');
    expect(canEnforceFollowOn(s)).toBe(false);
    s = nx(s, A(2), 'W:bowled W:bowled');
    expect(s.result!.summary).toBe('Australia won by an innings and 24 runs');
  });
});

describe('declarations', () => {
  it('ends the innings and sends the other side in', () => {
    let s = declare(over(three(), A(3), '4 .'));
    expect(inn(s).closeReason).toBe('declared');
    expect(s.status).toBe('inningsBreak');
    expect(inn(s).batters.filter((b) => b.status === 'notOut')).toHaveLength(2);
    s = startNextInnings(s);
    expect(inn(s).battingTeam).toBe('AUS');
    expect(inn(s).target).toBeNull();
  });
  it('is refused twice and after the match', () => {
    const done = declare(three());
    expect(() => declare(done)).toThrow(RulesError);
  });
  it('is refused in one-day', () => {
    expect(() => declare(oneDay())).toThrow(RulesError);
  });
  it('a declaration in the fourth innings forfeits the chase', () => {
    let s = declare(over(three(), A(3), '6 6 6 6 .')); // ENG 24 declared
    s = nx(s, E(3), 'W:bowled W:bowled'); // AUS 0
    s = nx(s, A(2), '1 W:bowled W:bowled'); // ENG 25
    s = startNextInnings(s);
    s = declare(over(s, E(3), '4'));
    expect(s.status).toBe('finished');
    expect(s.result!.winner).toBe('ENG');
    expect(s.result!.summary).toBe('England won by 21 runs');
  });
});

describe('fourth innings', () => {
  const setup = () => nx(after2(), A(2), '1 W:bowled W:bowled'); // ENG 24 + 1, AUS 0 (follow-on declined)
  const chase = () => startNextInnings(setup());
  it('chases the combined lead plus one', () => {
    const s = chase();
    expect(inn(s).number).toBe(4);
    expect(inn(s).target).toBe(26);
    expect(situationText(s)).toBe('Australia need 26 runs to win');
  });
  it('the break before it says what is needed', () => {
    expect(situationText(setup())).toBe('Australia need 26 runs to win');
  });
  it('wins mid-over on reaching the target', () => {
    const s = over(chase(), E(3), '6 6 6 6 r2');
    expect(s.result!.summary).toBe('Australia won by 2 wickets');
  });
  it('loses when bowled out short', () => {
    expect(over(chase(), E(3), 'W:bowled W:bowled').result!.summary).toBe('England won by 25 runs');
  });
  it('can tie', () => {
    let s = over(chase(), E(3), '6 6 6 6 1 W:bowled');
    s = over(s, E(2), 'W:bowled');
    expect(s.result).toMatchObject({ kind: 'tie', summary: 'Match tied' });
  });
  it('time up while chasing ends in a draw', () => {
    const tiny: TestLength = { days: 1, oversPerDay: 3, followOnMargin: 20, newBallOvers: 3 };
    let s = declare(over(three(tiny), A(3), '6 . . . . .')); // ENG 6 declared
    s = nx(s, E(3), 'W:bowled W:bowled'); // AUS 0
    s = nx(s, A(2), '. . . . W:bowled W:bowled'); // ENG bowled out again: AUS need 7
    s = startNextInnings(s);
    expect(inn(s).target).toBe(7);
    s = over(s, E(3), '. . . . . .');
    expect(s.result).toMatchObject({ kind: 'draw' });
    expect(inn(s).closeReason).toBe('time');
  });
  it('a win on the last over still beats the draw', () => {
    const tiny: TestLength = { days: 1, oversPerDay: 3, followOnMargin: 20, newBallOvers: 3 };
    let s = declare(over(three(tiny), A(3), '6 . . . . .'));
    s = nx(s, E(3), 'W:bowled W:bowled');
    s = nx(s, A(2), '. . . . W:bowled W:bowled');
    s = over(startNextInnings(s), E(3), '. . . . 6 r1');
    expect(s.result!.summary).toBe('Australia won by 2 wickets');
  });
});

describe('sessions between innings', () => {
  it('takes a pending break when the next innings starts', () => {
    let s = over(three(), A(3), '. . . . . .');
    s = over(s, A(2), '. . . . W:bowled W:bowled');
    expect(s.status).toBe('inningsBreak');
    expect(endOfSessionPending(s)).toBe(true);
    s = startNextInnings(s);
    expect(s.clock!.session).toBe(2);
    expect(s.status).toBe('inProgress');
  });
});

describe('new ball', () => {
  const test: TestLength = { days: 5, oversPerDay: 30, followOnMargin: 100, newBallOvers: 3 };
  it('becomes available after the set number of overs', () => {
    const s = testMatch({ test });
    expect(newBallAvailable(s)).toBe(false);
    const t = dotOvers(s, 3, [A(11), A(10)]);
    expect(newBallAvailable(t)).toBe(true);
  });
  it('resets the ball age', () => {
    const t = takeNewBall(dotOvers(testMatch({ test }), 3, [A(11), A(10)]));
    expect(inn(t).ballAgeOvers).toBe(0);
    expect(newBallAvailable(t)).toBe(false);
  });
  it('is refused too early and mid-over', () => {
    expect(() => takeNewBall(testMatch({ test }))).toThrow(RulesError);
    const t = over(dotOvers(testMatch({ test }), 3, [A(11), A(10)]), A(10), '. .');
    expect(() => takeNewBall(t)).toThrow(RulesError);
  });
  it('is never available in a one-day match', () => {
    expect(newBallAvailable(play(testMatch({ test }), ''))).toBe(false);
  });
  it('the old ball carries into the next innings', () => {
    let s = over(testMatch({ test, xiSize: 3 }), A(3), '. . . . . .');
    s = declare(s);
    expect(currentInnings(startNextInnings(s))!.ballAgeOvers).toBe(1);
  });
});

describe('situation text', () => {
  it('reports who leads', () => {
    expect(situationText(nx(eng24(), E(3), '2'))).toBe('England lead by 22 runs');
  });
  it('reports the first innings', () => {
    expect(situationText(over(three(), A(3), '4'))).toBe('England are 4/0');
  });
  it('trailing side leads once ahead', () => {
    expect(situationText(nx(eng24(), E(3), '6 6 6 6 6'))).toBe('Australia lead by 6 runs');
  });
  it('a draw reads as drawn', () => {
    const tiny: TestLength = { days: 1, oversPerDay: 2, followOnMargin: 20, newBallOvers: 3 };
    const s = over(over(three(tiny), A(3), '. . . . . .'), A(2), '. . . . . .');
    expect(situationText(s)).toBe('Match drawn');
  });
});
