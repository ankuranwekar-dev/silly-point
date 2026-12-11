import type {
  BatterCard, BowlerCard, InningsState, MatchConfig, MatchState, TeamId,
} from '../../core';
import { RulesError } from './errors';

/** 0 = home side (teams[0]), 1 = away side (teams[1]). */
export function teamIndex(config: MatchConfig, team: TeamId): 0 | 1 {
  if (config.teams[0] === team) return 0;
  if (config.teams[1] === team) return 1;
  throw new RulesError(`team ${team} is not in this match`);
}

export function otherTeam(config: MatchConfig, team: TeamId): TeamId {
  return teamIndex(config, team) === 0 ? config.teams[1] : config.teams[0];
}

/** The innings in play (or the last one played), or null before the toss. */
export function currentInnings(state: MatchState): InningsState | null {
  return state.innings[state.current] ?? null;
}

/** "12.3" for 75 legal balls. */
export function oversText(balls: number): string {
  return `${Math.floor(balls / 6)}.${balls % 6}`;
}

/** Index of the over the next delivery belongs to (0-based). */
export function overIndex(inn: InningsState): number {
  return Math.floor(inn.balls / 6);
}

/**
 * True once any delivery (even a wide) has been bowled in the current over.
 * Until then the captain may still change his mind about the bowler.
 */
export function overStarted(inn: InningsState): boolean {
  const last = inn.log[inn.log.length - 1];
  return last !== undefined && last.over === overIndex(inn);
}

export function batterCard(inn: InningsState, id: string): BatterCard {
  const card = inn.batters.find((b) => b.playerId === id);
  if (!card) throw new RulesError(`${id} is not in this batting order`);
  return card;
}

export function bowlerCardOrNull(inn: InningsState, id: string): BowlerCard | null {
  return inn.bowlers.find((b) => b.playerId === id) ?? null;
}

/** Players who may bowl the next over: not last over's bowler, not at quota (Laws + competition rules). */
export function eligibleBowlersFor(config: MatchConfig, inn: InningsState): string[] {
  const xi = config.xi[teamIndex(config, inn.bowlingTeam)];
  const quota = config.rules.maxOversPerBowler;
  const notLast = xi.filter((id) => id !== inn.lastOverBowlerId);
  if (quota === null) return notLast;
  const withinQuota = notLast.filter((id) => (bowlerCardOrNull(inn, id)?.balls ?? 0) < quota * 6);
  // A tiny XI (e.g. a 3-player Super Over side) can run out of legal bowlers; never deadlock the match.
  return withinQuota.length > 0 ? withinQuota : notLast;
}

/** A private mutable copy of an innings: arrays and cards are copied, so the input is never touched. */
export function draftInnings(inn: InningsState): InningsState {
  return {
    ...inn,
    battingOrder: inn.battingOrder,
    extras: { ...inn.extras },
    batters: inn.batters.map((b) => ({ ...b })),
    bowlers: inn.bowlers.map((b) => ({ ...b })),
    fallOfWickets: [...inn.fallOfWickets],
    partnerships: inn.partnerships.map((p) => ({ ...p })),
    log: [...inn.log],
  };
}

export function withInnings(state: MatchState, index: number, inn: InningsState): MatchState {
  return { ...state, innings: state.innings.map((x, i) => (i === index ? inn : x)) };
}

/** Builds a fresh innings with the two openers at the crease. */
export function createInnings(
  config: MatchConfig,
  number: number,
  battingTeam: TeamId,
  opts: { target: number | null; ballAgeOvers: number; followOn: boolean },
): InningsState {
  const bi = teamIndex(config, battingTeam);
  const order = [...config.xi[bi]];
  if (order.length < 2) throw new RulesError('a side needs at least two players');
  const batters: BatterCard[] = order.map((playerId, i) => ({
    playerId, runs: 0, balls: 0, fours: 0, sixes: 0,
    status: i < 2 ? 'batting' : 'yetToBat', dismissal: null,
  }));
  return {
    number,
    battingTeam,
    bowlingTeam: otherTeam(config, battingTeam),
    battingOrder: order,
    runs: 0,
    wickets: 0,
    balls: 0,
    extras: { wides: 0, noBalls: 0, byes: 0, legByes: 0 },
    batters,
    bowlers: [],
    strikerId: order[0]!,
    nonStrikerId: order[1]!,
    currentBowlerId: null,
    lastOverBowlerId: null,
    fallOfWickets: [],
    partnerships: [{ wicket: 1, batterA: order[0]!, batterB: order[1]!, runs: 0, balls: 0 }],
    log: [],
    target: opts.target,
    freeHit: false,
    ballAgeOvers: opts.ballAgeOvers,
    followOn: opts.followOn,
    closed: false,
    closeReason: null,
  };
}

/** Wickets that make a side all out: everyone but the last batter. */
export function allOutWickets(inn: InningsState): number {
  return inn.battingOrder.length - 1;
}

/** Marks the innings closed; batters still at the crease are not out. */
export function closeInnings(inn: InningsState, reason: NonNullable<InningsState['closeReason']>): void {
  inn.closed = true;
  inn.closeReason = reason;
  for (const b of inn.batters) if (b.status === 'batting') b.status = 'notOut';
}

/** Sum of runs scored by one team across all its innings so far. */
export function teamTotal(state: MatchState, team: TeamId): number {
  let sum = 0;
  for (const inn of state.innings) if (inn.battingTeam === team) sum += inn.runs;
  return sum;
}
