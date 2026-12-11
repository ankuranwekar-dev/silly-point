/** Silly Point content: teams, players, grounds, broadcast identity and commentary. */
import type { Player, TeamId } from '../core';
import { TEAM_LIST } from './teams';
import type { TeamEntry } from './teams';

export type { TeamEntry } from './teams';
export type { Broadcaster, Sponsor } from './broadcast';
export type { MatchKits } from './kits';

export const TEAMS: TeamEntry[] = TEAM_LIST;

const teamById = new Map<TeamId, TeamEntry>(TEAMS.map((t) => [t.id, t]));
const playerById = new Map<string, Player>(TEAMS.flatMap((t) => t.squad).map((p) => [p.id, p]));

export function getTeam(id: TeamId): TeamEntry {
  const t = teamById.get(id);
  if (!t) throw new Error(`unknown team '${id}'`);
  return t;
}

export function getPlayer(id: string): Player {
  const p = playerById.get(id);
  if (!p) throw new Error(`unknown player '${id}'`);
  return p;
}

export function allPlayers(): Player[] {
  return TEAMS.flatMap((t) => t.squad);
}

export { GROUNDS, getGround } from './grounds';
export { kitsForMatch, kitDistance, whitesDistance } from './kits';
export { BROADCASTER, COMMENTATORS, SPONSORS } from './broadcast';
export { COMMENTARY, pickLine, fillLine } from './commentary';
export type { PickedLine } from './commentary';
export { overall, xiStrength } from './rating';
