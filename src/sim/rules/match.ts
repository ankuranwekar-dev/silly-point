import type { MatchConfig, MatchState, Toss } from '../../core';
import { RulesError } from './errors';
import {
  batterCard, createInnings, currentInnings, draftInnings, eligibleBowlersFor, otherTeam, overStarted,
  withInnings,
} from './innings';
import { startClock } from './test-clock';

export function createMatch(config: MatchConfig): MatchState {
  if (config.format === 'oneDay' && (config.overs === null || config.overs < 1)) {
    throw new RulesError('a one-day match needs at least one over');
  }
  if (config.format === 'test' && config.test === null) throw new RulesError('a Test needs a TestLength');
  for (const xi of config.xi) if (xi.length < 2) throw new RulesError('each side needs at least two players');
  return {
    config, toss: null, innings: [], current: -1, status: 'notStarted', clock: null, result: null, sequence: 0,
  };
}

/** Sets up the first innings: the toss winner bats or bowls, openers at the crease, status inProgress. */
export function applyToss(state: MatchState, toss: Toss): MatchState {
  if (state.status !== 'notStarted') throw new RulesError('the toss has already happened');
  const { teams } = state.config;
  if (toss.winner !== teams[0] && toss.winner !== teams[1]) throw new RulesError('the toss winner is not in this match');
  const batting = toss.elected === 'bat' ? toss.winner : otherTeam(state.config, toss.winner);
  const inn = createInnings(state.config, 1, batting, { target: null, ballAgeOvers: 0, followOn: false });
  return {
    ...state,
    toss,
    innings: [inn],
    current: 0,
    status: 'inProgress',
    clock: state.config.format === 'test' ? startClock() : null,
  };
}

/** Players in the fielding XI who may bowl the next over (keepers included). */
export function eligibleBowlers(state: MatchState): string[] {
  const inn = currentInnings(state);
  if (state.status !== 'inProgress' || inn === null || inn.closed) return [];
  return eligibleBowlersFor(state.config, inn);
}

/** Chooses the bowler for the over about to start. Allowed until the first delivery of the over is bowled. */
export function setBowler(state: MatchState, bowlerId: string): MatchState {
  const inn = currentInnings(state);
  if (state.status !== 'inProgress' || inn === null || inn.closed) throw new RulesError('no innings in progress');
  if (overStarted(inn)) throw new RulesError('an over is in progress');
  if (!eligibleBowlersFor(state.config, inn).includes(bowlerId)) throw new RulesError(`${bowlerId} may not bowl this over`);
  return withInnings(state, state.current, { ...inn, currentBowlerId: bowlerId });
}

/**
 * Overrides who comes in after a wicket, but only until he has faced a ball:
 * i.e. the last delivery was the wicket and the new batter's slot still has no balls.
 * The chosen player must be yet to bat. The displaced player goes back to yetToBat.
 */
export function setNextBatter(state: MatchState, playerId: string): MatchState {
  const inn0 = currentInnings(state);
  if (state.status !== 'inProgress' || inn0 === null || inn0.closed) throw new RulesError('no innings in progress');
  const last = inn0.log[inn0.log.length - 1];
  if (last === undefined || last.outcome.wicket === null) throw new RulesError('no batter has just come in');
  const inn = draftInnings(inn0);
  const arrivals = inn.partnerships[inn.partnerships.length - 1]!;
  const incomingId = arrivals.batterB; // partnership entries list [survivor, newcomer]
  if (batterCard(inn, playerId).status !== 'yetToBat') throw new RulesError(`${playerId} has already batted or is batting`);
  const incoming = batterCard(inn, incomingId);
  incoming.status = 'yetToBat';
  batterCard(inn, playerId).status = 'batting';
  arrivals.batterB = playerId;
  if (inn.strikerId === incomingId) inn.strikerId = playerId;
  else if (inn.nonStrikerId === incomingId) inn.nonStrikerId = playerId;
  return withInnings(state, state.current, inn);
}

/** A new ball is due after `newBallOvers` overs (Tests). */
export function newBallAvailable(state: MatchState): boolean {
  const test = state.config.test;
  const inn = currentInnings(state);
  return test !== null && state.status === 'inProgress' && inn !== null && !inn.closed
    && inn.ballAgeOvers >= test.newBallOvers;
}

/** Takes the new ball between overs. */
export function takeNewBall(state: MatchState): MatchState {
  if (!newBallAvailable(state)) throw new RulesError('a new ball is not yet available');
  const inn = currentInnings(state)!;
  if (overStarted(inn)) throw new RulesError('a new ball can only be taken between overs');
  return withInnings(state, state.current, { ...inn, ballAgeOvers: 0 });
}
