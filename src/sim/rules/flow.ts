import type { MatchState, TeamId } from '../../core';
import { RulesError } from './errors';
import {
  closeInnings, createInnings, currentInnings, draftInnings, otherTeam, teamTotal, withInnings,
} from './innings';
import { chaseResult, DRAW_RESULT, finishMatch, inningsVictory } from './results';
import { advanceClock, endOfSessionPending, timeIsUp } from './test-clock';

/**
 * Decides what follows an innings that has just closed: the interval before the next
 * innings, or the end of the match with its result.
 */
export function afterInningsClosed(state: MatchState): MatchState {
  const inn = currentInnings(state)!;
  const breakState: MatchState = { ...state, status: 'inningsBreak' };

  if (state.config.format === 'oneDay') {
    return state.current === 0 ? breakState : finishMatch(state, chaseResult(state, inn));
  }

  // Tests. Out of time beats everything except a result already on the board.
  if (inn.closeReason === 'time') return finishMatch(state, DRAW_RESULT);
  switch (inn.number) {
    case 3: {
      const win = inn.closeReason === 'target' ? null : inningsVictory(state, inn);
      if (win !== null) return finishMatch(state, win);
      break;
    }
    case 4:
      return finishMatch(state, chaseResult(state, inn));
    default:
      break;
  }
  return timeIsUp(breakState) ? finishMatch(breakState, DRAW_RESULT) : breakState;
}

/** Test only: after innings 2, may the side that led by enough force the other to bat again? */
export function canEnforceFollowOn(state: MatchState): boolean {
  const test = state.config.test;
  if (test === null || state.status !== 'inningsBreak' || state.current !== 1) return false;
  const first = state.innings[0]!;
  const second = state.innings[1]!;
  return first.runs - second.runs >= test.followOnMargin;
}

/**
 * Records the captain's follow-on decision. It is stored on innings 2 (`followOn` = true
 * means the side that batted in innings 2 will bat again), and copied to innings 3 when it starts.
 * Not calling this is the same as declining.
 */
export function enforceFollowOn(state: MatchState, enforce: boolean): MatchState {
  if (enforce && !canEnforceFollowOn(state)) throw new RulesError('the follow-on cannot be enforced');
  if (state.config.test === null || state.status !== 'inningsBreak' || state.current !== 1) {
    throw new RulesError('the follow-on is decided between innings 2 and 3 of a Test');
  }
  const inn = draftInnings(state.innings[1]!);
  inn.followOn = enforce;
  return withInnings(state, 1, inn);
}

/** Ends the current innings by declaration (Tests, Law 15). */
export function declare(state: MatchState): MatchState {
  if (state.config.test === null) throw new RulesError('only Test sides may declare');
  if (state.status !== 'inProgress') throw new RulesError('no innings in progress');
  const inn = draftInnings(currentInnings(state)!);
  if (inn.closed) throw new RulesError('the innings is already over');
  closeInnings(inn, 'declared');
  return afterInningsClosed(withInnings(state, state.current, inn));
}

/** Who bats next, and what they must chase, once the innings break is over. */
function nextInningsPlan(state: MatchState): { team: TeamId; target: number | null; followOn: boolean } {
  const config = state.config;
  const last = currentInnings(state)!;
  if (config.format === 'oneDay') {
    return { team: last.bowlingTeam, target: last.runs + 1, followOn: false };
  }
  switch (state.current) {
    case 0: return { team: last.bowlingTeam, target: null, followOn: false };
    case 1: {
      const enforced = last.followOn;
      return { team: enforced ? last.battingTeam : state.innings[0]!.battingTeam, target: null, followOn: enforced };
    }
    default: {
      // Innings 4: the side that batted once chases the lead of the side that batted twice.
      const twice = last.battingTeam;
      const once = otherTeam(config, twice);
      return { team: once, target: teamTotal(state, twice) - teamTotal(state, once) + 1, followOn: false };
    }
  }
}

/**
 * Moves from an innings break to the next innings. One-day: innings 2 chases innings 1 + 1.
 * Tests: handles innings 2, 3 (including the follow-on) and 4. If a session break is still
 * pending it is taken first (the interval between innings is itself a break), and if the
 * match has run out of time it ends as a draw instead of starting an innings.
 */
export function startNextInnings(state: MatchState): MatchState {
  if (state.status !== 'inningsBreak') throw new RulesError('there is no innings break to leave');
  let s = state;
  while (endOfSessionPending(s)) s = advanceClock(s);
  if (timeIsUp(s)) return finishMatch(s, DRAW_RESULT);
  const maxInnings = state.config.format === 'oneDay' ? 2 : 4;
  if (s.innings.length >= maxInnings) throw new RulesError('the match has no further innings');

  const plan = nextInningsPlan(s);
  const prev = currentInnings(s)!;
  // The ball carries on between Test innings; a one-day side gets a fresh white ball.
  const ballAge = s.config.format === 'test' ? prev.ballAgeOvers : 0;
  const inn = createInnings(s.config, s.innings.length + 1, plan.team, {
    target: plan.target, ballAgeOvers: ballAge, followOn: plan.followOn,
  });
  return { ...s, innings: [...s.innings, inn], current: s.innings.length, status: 'inProgress' };
}
