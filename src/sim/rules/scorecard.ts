import type { InningsState, MatchState, TeamId } from '../../core';
import { dismissalText } from './dismissals';
import { RulesError } from './errors';
import { oversText } from './innings';
import { resolveName } from './names';
import type { NameLookup } from './names';

export interface ScorecardBatterRow {
  playerId: string;
  name: string;
  /** "c Smith b Jones", "lbw b Jones", "run out (Smith)", "st †Keeper b Spinner", "not out". */
  dismissal: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  /** Runs per 100 balls; null before facing a ball. */
  strikeRate: number | null;
  status: 'batting' | 'out' | 'notOut';
}

export interface ScorecardBowlerRow {
  playerId: string;
  name: string;
  /** "4.2" style. */
  overs: string;
  maidens: number;
  runs: number;
  wickets: number;
  wides: number;
  noBalls: number;
  /** Runs per over; null before a legal ball. */
  economy: number | null;
}

export interface Scorecard {
  inningsNumber: number;
  battingTeam: TeamId;
  bowlingTeam: TeamId;
  batters: ScorecardBatterRow[];
  didNotBat: string[];
  extras: { byes: number; legByes: number; wides: number; noBalls: number; total: number; text: string };
  total: { runs: number; wickets: number; overs: string; text: string };
  /** "1-23 (Smith, 3.4 ov), 2-40 (Jones, 8.1 ov)". */
  fallOfWickets: string;
  bowlers: ScorecardBowlerRow[];
}

function round(n: number, places: number): number {
  const f = places === 1 ? 10 : 100;
  return Math.round(n * f) / f;
}

function extrasText(inn: InningsState): string {
  const e = inn.extras;
  const parts: string[] = [];
  if (e.byes > 0) parts.push(`b ${e.byes}`);
  if (e.legByes > 0) parts.push(`lb ${e.legByes}`);
  if (e.wides > 0) parts.push(`w ${e.wides}`);
  if (e.noBalls > 0) parts.push(`nb ${e.noBalls}`);
  return parts.length === 0 ? '0' : parts.join(', ');
}

/** Display-ready scorecard of one innings (0-based index). `names` maps player ids to display names. */
export function scorecard(state: MatchState, inningsIndex: number, names?: NameLookup): Scorecard {
  const inn = state.innings[inningsIndex];
  if (inn === undefined) throw new RulesError(`no innings ${inningsIndex}`);
  const name = (id: string): string => resolveName(names, id);

  const batters: ScorecardBatterRow[] = [];
  const didNotBat: string[] = [];
  for (const b of inn.batters) {
    if (b.status === 'yetToBat') { didNotBat.push(name(b.playerId)); continue; }
    batters.push({
      playerId: b.playerId, name: name(b.playerId), dismissal: dismissalText(b, names),
      runs: b.runs, balls: b.balls, fours: b.fours, sixes: b.sixes,
      strikeRate: b.balls === 0 ? null : round((b.runs * 100) / b.balls, 2),
      status: b.status,
    });
  }

  const extrasTotal = inn.extras.wides + inn.extras.noBalls + inn.extras.byes + inn.extras.legByes;
  const overs = oversText(inn.balls);
  const fow = inn.fallOfWickets
    .map((f) => `${f.wicket}-${f.runs} (${name(f.playerOutId)}, ${oversText(f.balls)} ov)`)
    .join(', ');

  const bowlers: ScorecardBowlerRow[] = inn.bowlers.map((b) => ({
    playerId: b.playerId, name: name(b.playerId), overs: oversText(b.balls), maidens: b.maidens,
    runs: b.runs, wickets: b.wickets, wides: b.wides, noBalls: b.noBalls,
    economy: b.balls === 0 ? null : round((b.runs * 6) / b.balls, 2),
  }));

  return {
    inningsNumber: inn.number,
    battingTeam: inn.battingTeam,
    bowlingTeam: inn.bowlingTeam,
    batters,
    didNotBat,
    extras: { ...inn.extras, total: extrasTotal, text: `${extrasTotal} (${extrasText(inn)})` },
    total: {
      runs: inn.runs, wickets: inn.wickets, overs,
      text: `${inn.runs}/${inn.wickets} (${overs} ov)`,
    },
    fallOfWickets: fow,
    bowlers,
  };
}
