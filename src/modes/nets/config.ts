/** Who plays whom in the nets, and how a configuration becomes a ball request. */
import { hashSeed } from '../../core';
import type { Difficulty, Player, TeamId } from '../../core';
import { TEAMS, getGround, getTeam, kitsForMatch } from '../../data';
import type { BallRequest, BowlSetup, HumanSide } from '../../game/delivery';

export interface NetsConfig {
  human: HumanSide;
  team: TeamId;
  player: string;
  opp: TeamId;
  oppPlayer: string;
  difficulty: Difficulty;
}

export const TEAM_IDS: readonly TeamId[] = TEAMS.map((t) => t.id);

/** Players you can pick for a side: anyone bats; only bowlers bowl. */
export function candidates(team: TeamId, role: 'bat' | 'bowl'): Player[] {
  const squad = getTeam(team).squad;
  return role === 'bowl' ? squad.filter((p) => p.bowling !== null) : squad.slice();
}

function firstOf(team: TeamId, role: 'bat' | 'bowl', prefer?: (p: Player) => boolean): Player {
  const list = candidates(team, role);
  return (prefer && list.find(prefer)) || list[0]!;
}

export function defaultConfig(human: HumanSide = 'bat', difficulty: Difficulty = 'firstClass'): NetsConfig {
  return fixPlayers({
    human, team: 'IND', player: '', opp: 'AUS', oppPlayer: '', difficulty,
  }, true);
}

/** Make sure both chosen players still belong to their teams and suit the mode. */
export function fixPlayers(c: NetsConfig, reset = false): NetsConfig {
  const mine = c.human === 'bat' ? 'bat' : 'bowl';
  const theirs = c.human === 'bat' ? 'bowl' : 'bat';
  const okMine = !reset && candidates(c.team, mine).some((p) => p.id === c.player);
  const okTheirs = !reset && candidates(c.opp, theirs).some((p) => p.id === c.oppPlayer);
  const pace = (p: Player): boolean => p.bowling?.style === 'fast';
  return {
    ...c,
    player: okMine ? c.player : (mine === 'bowl' ? firstOf(c.team, 'bowl', pace) : firstOf(c.team, 'bat')).id,
    oppPlayer: okTheirs ? c.oppPlayer : (theirs === 'bowl' ? firstOf(c.opp, 'bowl', pace) : firstOf(c.opp, 'bat')).id,
  };
}

export function cycle<T>(list: readonly T[], current: T, step: 1 | -1): T {
  const i = Math.max(0, list.indexOf(current));
  return list[(i + step + list.length) % list.length]!;
}

export function playerOf(id: string, team: TeamId): Player {
  return getTeam(team).squad.find((p) => p.id === id) ?? getTeam(team).squad[0]!;
}

/** The two players for this ball, from your side and theirs. */
export function pairing(c: NetsConfig): { striker: Player; bowler: Player } {
  const mine = playerOf(c.player, c.team);
  const theirs = playerOf(c.oppPlayer, c.opp);
  return c.human === 'bat' ? { striker: mine, bowler: theirs } : { striker: theirs, bowler: mine };
}

export function buildBallRequest(c: NetsConfig, ballNo: number, sessionSeed: number, gameSpeed: number, bowlSetup?: BowlSetup): BallRequest {
  const { striker, bowler } = pairing(c);
  const batTeam = c.human === 'bat' ? c.team : c.opp;
  const fieldTeam = c.human === 'bat' ? c.opp : c.team;
  const bat = getTeam(batTeam);
  const field = getTeam(fieldTeam);
  const kits = kitsForMatch(bat, field, 'oneDay');
  const nonStriker = bat.squad.slice(0, 11).find((p) => p.id !== striker.id && p.role !== 'bowler') ?? bat.squad[1]!;
  const keeper = field.squad.find((p) => p.role === 'keeper') ?? field.squad[4]!;
  const slips = field.squad.slice(0, 11).filter((p) => p.id !== bowler.id && p.id !== keeper.id).slice(0, 2);
  const ground = getGround(getTeam(c.team).homeGroundId);
  return {
    seed: hashSeed(sessionSeed, ballNo),
    human: c.human,
    bowler, striker, nonStriker, keeper, slips,
    batKit: kits.home, fieldKit: kits.away,
    ground,
    conditions: { pitch: ground.pitch, wear: 0.25, weather: ground.weather[0] ?? 'sunny', light: 'day', ballAgeOvers: 8, ball: 'white' },
    difficulty: c.difficulty,
    gameSpeed,
    bowlSetup,
    commentaryVars: { team: bat.name, opponent: field.name },
  };
}
