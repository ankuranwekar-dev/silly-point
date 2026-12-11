/**
 * Test helpers for the rules engine (not exported from index.ts, not for shipped code).
 *
 * Ball scripts read like a scorecard. Tokens are separated by spaces:
 *   .  0      dot ball                    1 2 3 5   that many runs run, off the bat
 *   4  6      boundary four / six         r4        four runs RUN (no boundary)
 *   wd        wide                        wd2       wide, 2 run      wd4  wide to the rope (5)
 *   nb        no-ball                     nb2       no-ball, 2 off the bat    nb6  six off a no-ball
 *   nb:b2     no-ball, 2 byes             nb:lb1    no-ball, 1 leg-bye
 *   b1 lb2    byes / leg-byes             b4 lb4    four byes / leg-byes
 *   W:bowled  wicket (bowled caught lbw runOut stumped hitWicket)
 *   <ball>/W:runOut    a wicket on top of a ball, e.g. `1/W:runOut`, `wd/W:stumped`, `nb/W:caught`
 * Wicket modifiers: `>bat` / `>bowl` = end broken (run outs), `*` = the non-striker is out,
 * `(ENG-07)` = fielder id.
 */
import { defaultRules, TEST_COMPACT } from '../../core';
import { makeMatchConfig } from '../../core/testkit';
import type { BallOutcome, DismissalKind, MatchConfig, MatchState, TestLength, WicketFact } from '../../core';
import { applyBall, applyToss, createMatch, currentInnings, eligibleBowlers, setBowler } from './index';

/** Player id helpers: E(1) = 'ENG-01' (home), A(11) = 'AUS-11' (away). */
export const E = (n: number): string => `ENG-${String(n).padStart(2, '0')}`;
export const A = (n: number): string => `AUS-${String(n).padStart(2, '0')}`;

const KINDS: Record<string, DismissalKind> = {
  bowled: 'bowled', caught: 'caught', lbw: 'lbw', runOut: 'runOut', stumped: 'stumped', hitWicket: 'hitWicket',
};

function parseWicket(spec: string, striker: string, nonStriker: string): WicketFact {
  const m = /^W:([A-Za-z]+)(>bat|>bowl)?(\*)?(?:\(([^)]+)\))?$/.exec(spec);
  if (!m) throw new Error(`bad wicket spec "${spec}"`);
  const kind = KINDS[m[1]!];
  if (kind === undefined) throw new Error(`unknown dismissal "${m[1]}"`);
  return {
    kind,
    playerOutId: m[3] ? nonStriker : striker,
    fielderId: m[4] ?? null,
    brokenAt: m[2] === '>bat' ? 'battingEnd' : m[2] === '>bowl' ? 'bowlingEnd' : null,
  };
}

/** Turns one script token into a full BallOutcome for the batters and bowler currently in. */
export function outcomeFor(state: MatchState, token: string, bowlerId?: string): BallOutcome {
  const inn = currentInnings(state);
  if (inn === null) throw new Error('no innings');
  const bowler = bowlerId ?? inn.currentBowlerId ?? eligibleBowlers(state)[0]!;
  const [headRaw, wicketSpec] = token.split('/') as [string, string | undefined];
  let head = headRaw;
  let wicket: WicketFact | null = null;
  if (head.startsWith('W:')) { wicket = parseWicket(head, inn.strikerId!, inn.nonStrikerId!); head = '0'; }
  if (wicketSpec !== undefined) wicket = parseWicket(wicketSpec, inn.strikerId!, inn.nonStrikerId!);

  const m = /^(wd|nb|b|lb)?(?::(b|lb))?(r?\d)?$/.exec(head === '.' ? '0' : head);
  if (!m) throw new Error(`bad ball token "${token}"`);
  const kind = m[1];
  const nbType = m[2];
  const digits = m[3];
  let runsType: BallOutcome['runsType'] = 'bat';
  if (kind === 'b') runsType = 'byes';
  else if (kind === 'lb') runsType = 'legByes';
  else if (kind === 'nb' && nbType === 'b') runsType = 'byes';
  else if (kind === 'nb' && nbType === 'lb') runsType = 'legByes';

  let completedRuns = 0;
  let boundary: 0 | 4 | 6 = 0;
  if (digits !== undefined) {
    if (digits.startsWith('r')) completedRuns = Number(digits.slice(1));
    else if (digits === '4') boundary = 4;
    else if (digits === '6') boundary = 6;
    else completedRuns = Number(digits);
  }
  return {
    bowlerId: bowler,
    strikerId: inn.strikerId!,
    nonStrikerId: inn.nonStrikerId!,
    extra: kind === 'wd' ? 'wide' : kind === 'nb' ? 'noBall' : 'none',
    noBallReason: kind === 'nb' ? 'overstep' : null,
    contact: kind === 'wd' ? 'none' : runsType === 'bat' ? 'bat' : 'pad',
    completedRuns,
    boundary,
    runsType,
    wicket,
    speedKph: 130,
    events: [],
  };
}

/** Plays a space-separated script of balls. The bowler is `bowlerId`, else whoever is bowling, else the first eligible. */
export function play(state: MatchState, script: string, bowlerId?: string): MatchState {
  let s = state;
  for (const token of script.split(/\s+/).filter((t) => t.length > 0)) {
    s = applyBall(s, outcomeFor(s, token, bowlerId));
  }
  return s;
}

/** Sets the bowler, then plays the script (which may be a part-over). */
export function over(state: MatchState, bowlerId: string, script: string): MatchState {
  return play(setBowler(state, bowlerId), script, bowlerId);
}

/** Plays whole overs of dot balls, alternating bowlers from the list. */
export function dotOvers(state: MatchState, count: number, bowlers: string[]): MatchState {
  let s = state;
  for (let i = 0; i < count; i++) s = over(s, bowlers[i % bowlers.length]!, '. . . . . .');
  return s;
}

export interface OneDayOpts {
  overs?: number;
  /** Players per side (default 11). All out = xiSize - 1 wickets. */
  xiSize?: number;
  rules?: Partial<MatchConfig['rules']>;
  /** Home (ENG) bat first by default. */
  elected?: 'bat' | 'bowl';
}

export function oneDayConfig(opts: OneDayOpts = {}): MatchConfig {
  const overs = opts.overs ?? 10;
  const base = makeMatchConfig({ overs, rules: { ...defaultRules('oneDay', overs), ...opts.rules } });
  const n = opts.xiSize ?? 11;
  return { ...base, xi: [base.xi[0].slice(0, n), base.xi[1].slice(0, n)] };
}

/** A one-day match after the toss: ENG bat first (unless elected otherwise). */
export function oneDay(opts: OneDayOpts = {}): MatchState {
  return applyToss(createMatch(oneDayConfig(opts)), { winner: 'ENG', elected: opts.elected ?? 'bat' });
}

export const TINY_TEST: TestLength = { days: 3, oversPerDay: 6, followOnMargin: 20, newBallOvers: 3 };

export interface TestOpts {
  test?: TestLength;
  xiSize?: number;
}

export function testConfig(opts: TestOpts = {}): MatchConfig {
  const base = makeMatchConfig({
    format: 'test', overs: null, test: opts.test ?? TEST_COMPACT, rules: defaultRules('test', null),
  });
  const n = opts.xiSize ?? 11;
  return { ...base, xi: [base.xi[0].slice(0, n), base.xi[1].slice(0, n)] };
}

/** A Test after the toss: ENG bat first. */
export function testMatch(opts: TestOpts = {}): MatchState {
  return applyToss(createMatch(testConfig(opts)), { winner: 'ENG', elected: 'bat' });
}

/** Recursively freezes data so any attempt to mutate it throws in strict mode. */
export function deepFreeze<T>(value: T): T {
  if (value !== null && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.freeze(value);
    for (const v of Object.values(value as Record<string, unknown>)) deepFreeze(v);
  }
  return value;
}
