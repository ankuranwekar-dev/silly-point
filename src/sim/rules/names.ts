import type { TeamId } from '../../core';

/**
 * Display names used in result and situation text. MatchState only carries team
 * ids, so the rules engine keeps this small table (the real country names).
 */
export const TEAM_NAMES: Record<TeamId, string> = {
  AFG: 'Afghanistan',
  AUS: 'Australia',
  BAN: 'Bangladesh',
  ENG: 'England',
  IND: 'India',
  IRE: 'Ireland',
  NZ: 'New Zealand',
  PAK: 'Pakistan',
  SA: 'South Africa',
  SL: 'Sri Lanka',
  WI: 'West Indies',
  ZIM: 'Zimbabwe',
};

export function teamName(id: TeamId): string {
  return TEAM_NAMES[id];
}

/** Resolves a player id to a display name; defaults to the id itself. */
export type NameLookup = Record<string, string> | ((playerId: string) => string);

export function resolveName(names: NameLookup | undefined, id: string): string {
  if (names === undefined) return id;
  if (typeof names === 'function') return names(id);
  return names[id] ?? id;
}

export function plural(n: number, one: string, many: string = `${one}s`): string {
  return `${n} ${n === 1 ? one : many}`;
}
