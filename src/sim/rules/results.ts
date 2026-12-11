import type { InningsState, MatchResult, MatchState, TeamId } from '../../core';
import { allOutWickets, otherTeam, teamTotal } from './innings';
import { plural, teamName } from './names';

/** Wickets still standing when the innings ended (a side is all out with one batter left). */
function wicketsInHand(inn: InningsState): number {
  return allOutWickets(inn) - inn.wickets;
}

function wonByRuns(winner: TeamId, runs: number, innings: boolean): MatchResult {
  const text = innings ? `an innings and ${plural(runs, 'run')}` : plural(runs, 'run');
  return {
    kind: 'won', winner, margin: innings ? { innings: true, runs } : { runs },
    summary: `${teamName(winner)} won by ${text}`, playerOfMatchId: null,
  };
}

function wonByWickets(winner: TeamId, wickets: number): MatchResult {
  return {
    kind: 'won', winner, margin: { wickets },
    summary: `${teamName(winner)} won by ${plural(wickets, 'wicket')}`, playerOfMatchId: null,
  };
}

export const TIE_RESULT: MatchResult = {
  kind: 'tie', winner: null, margin: null, summary: 'Match tied', playerOfMatchId: null,
};

export const DRAW_RESULT: MatchResult = {
  kind: 'draw', winner: null, margin: null, summary: 'Match drawn', playerOfMatchId: null,
};

/**
 * Result of a completed chase (one-day innings 2, or Test innings 4).
 * `target` is the winning score, so one short of it is a tie.
 */
export function chaseResult(state: MatchState, chase: InningsState): MatchResult {
  const target = chase.target ?? 0;
  if (chase.runs >= target) return wonByWickets(chase.battingTeam, wicketsInHand(chase));
  if (chase.runs === target - 1) return TIE_RESULT;
  return wonByRuns(otherTeam(state.config, chase.battingTeam), target - 1 - chase.runs, false);
}

/**
 * Test innings victory after the third innings: the side that batted twice
 * (`inn` is its second innings) did not even match the other side's single innings.
 * Returns null when the match goes on.
 */
export function inningsVictory(state: MatchState, inn: InningsState): MatchResult | null {
  const twice = inn.battingTeam;
  const once = otherTeam(state.config, twice);
  const deficit = teamTotal(state, once) - teamTotal(state, twice);
  return deficit >= 0 ? wonByRuns(once, deficit, true) : null;
}

/**
 * Player of the match: a simple, documented heuristic. Each player scores
 *   runs + 25 per wicket + 10 for a fifty + 25 more for a hundred + 15 for a five-wicket haul.
 * Candidates are the winning side's players (everyone on a tie or draw). The highest score wins;
 * a tie goes to the player listed first in the XIs (home side first), so it is deterministic.
 * Returns null if nobody scored a point.
 */
export function playerOfMatch(state: MatchState, winner: TeamId | null): string | null {
  const points = new Map<string, number>();
  const bump = (id: string, n: number): void => { points.set(id, (points.get(id) ?? 0) + n); };
  const wicketsBy = new Map<string, number>();
  for (const inn of state.innings) {
    for (const b of inn.batters) {
      if (b.balls === 0 && b.runs === 0) continue;
      bump(b.playerId, b.runs + (b.runs >= 100 ? 35 : b.runs >= 50 ? 10 : 0));
    }
    for (const b of inn.bowlers) {
      bump(b.playerId, b.wickets * 25 + (b.wickets >= 5 ? 15 : 0));
      wicketsBy.set(b.playerId, (wicketsBy.get(b.playerId) ?? 0) + b.wickets);
    }
  }
  const pool: string[] = [];
  state.config.xi.forEach((xi, i) => {
    if (winner === null || state.config.teams[i] === winner) pool.push(...xi);
  });
  let best: string | null = null;
  let bestPoints = 0;
  for (const id of pool) {
    const p = points.get(id) ?? 0;
    if (p > bestPoints) { best = id; bestPoints = p; }
  }
  return best;
}

/** Stamps the player of the match onto a result and finishes the match. */
export function finishMatch(state: MatchState, result: MatchResult): MatchState {
  return {
    ...state,
    status: 'finished',
    result: { ...result, playerOfMatchId: playerOfMatch(state, result.winner) },
  };
}
