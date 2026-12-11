import type { InningsState, MatchState } from '../../core';
import { currentInnings, oversText, otherTeam, teamTotal } from './innings';
import { plural, teamName } from './names';

/** Runs per over so far; 0 before the first legal ball. */
export function runRate(inn: InningsState): number {
  return inn.balls === 0 ? 0 : (inn.runs * 6) / inn.balls;
}

/** Runs still needed to win while chasing (never negative); null when there is no target. */
export function runsNeeded(state: MatchState): number | null {
  const inn = currentInnings(state);
  if (inn === null || inn.target === null) return null;
  return Math.max(0, inn.target - inn.runs);
}

/** Legal balls left in the innings in a one-day match; null in a Test. */
export function ballsRemaining(state: MatchState): number | null {
  const inn = currentInnings(state);
  const overs = state.config.overs;
  if (inn === null || overs === null) return null;
  return Math.max(0, overs * 6 - inn.balls);
}

/** Runs per over needed to win; null when not chasing a limited-overs target or no balls remain. */
export function requiredRate(state: MatchState): number | null {
  const need = runsNeeded(state);
  const left = ballsRemaining(state);
  if (need === null || left === null || left === 0) return null;
  return (need * 6) / left;
}

export function isFreeHit(state: MatchState): boolean {
  return currentInnings(state)?.freeHit ?? false;
}

/** Large enough to mean "no restriction": a side has at most 9 fielders besides bowler and keeper. */
export const NO_RESTRICTION = 9;
/** Matches this long or longer use the 50-over pattern. */
const LONG_FORMAT_OVERS = 40;

/**
 * Fielding restrictions, scaled to the match length (playing conditions, not the Laws).
 * 40+ overs: first 20% = 2 outside the circle ('powerplay'), last 20% = 5 ('death'), else 4 ('middle').
 * Fewer: first 30% = 2 ('powerplay'), the rest 5 ('afterPowerplay'). Tests: none.
 * Integer comparisons only, so the phase edges are exact.
 */
export function fieldingRestriction(state: MatchState): { maxOutsideCircle: number; phase: string } {
  const overs = state.config.overs;
  const inn = currentInnings(state);
  if (overs === null || !state.config.rules.fieldingRestrictions) {
    return { maxOutsideCircle: NO_RESTRICTION, phase: 'none' };
  }
  const over = inn === null ? 0 : Math.floor(inn.balls / 6);
  if (overs >= LONG_FORMAT_OVERS) {
    if (over * 5 < overs) return { maxOutsideCircle: 2, phase: 'powerplay' };
    if (over * 5 >= overs * 4) return { maxOutsideCircle: 5, phase: 'death' };
    return { maxOutsideCircle: 4, phase: 'middle' };
  }
  if (over * 10 < overs * 3) return { maxOutsideCircle: 2, phase: 'powerplay' };
  return { maxOutsideCircle: 5, phase: 'afterPowerplay' };
}

/** One line for the scoreboard and commentary: "India need 34 runs from 21 balls". */
export function situationText(state: MatchState): string {
  if (state.status === 'notStarted') return 'Match yet to start';
  if (state.status === 'finished' && state.result !== null) return state.result.summary;
  const inn = currentInnings(state);
  if (inn === null) return 'Match yet to start';
  const bat = teamName(inn.battingTeam);
  const config = state.config;

  if (config.format === 'oneDay') {
    if (state.status === 'inningsBreak') {
      const chaser = teamName(inn.bowlingTeam);
      return `${chaser} need ${plural(inn.runs + 1, 'run')} from ${plural((config.overs ?? 0) * 6, 'ball')}`;
    }
    if (inn.target !== null) {
      return `${bat} need ${plural(runsNeeded(state) ?? 0, 'run')} from ${plural(ballsRemaining(state) ?? 0, 'ball')}`;
    }
    return `${bat} are ${inn.runs}/${inn.wickets} after ${oversText(inn.balls)} overs`;
  }

  if (inn.target !== null && state.status === 'inProgress') {
    return `${bat} need ${plural(runsNeeded(state) ?? 0, 'run')} to win`;
  }
  if (state.status === 'inningsBreak' && state.current === 2) {
    const chaser = teamName(otherTeam(config, inn.battingTeam));
    const need = teamTotal(state, inn.battingTeam) - teamTotal(state, otherTeam(config, inn.battingTeam)) + 1;
    return `${chaser} need ${plural(need, 'run')} to win`;
  }
  if (state.current === 0 && state.status === 'inProgress') return `${bat} are ${inn.runs}/${inn.wickets}`;
  // Innings 2 and 3, and the breaks after 1 and 2: whoever leads on aggregate.
  const home = config.teams[0];
  const away = config.teams[1];
  const diff = teamTotal(state, home) - teamTotal(state, away);
  if (diff === 0) return 'Scores are level';
  return diff > 0
    ? `${teamName(home)} lead by ${plural(diff, 'run')}`
    : `${teamName(away)} lead by ${plural(-diff, 'run')}`;
}
