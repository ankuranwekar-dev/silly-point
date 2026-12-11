/**
 * Small factories for tests and labs, so every builder constructs players,
 * teams and grounds the same way without depending on src/data.
 * Not for use in shipped game code.
 */
import { DEFAULT_ONE_DAY_OVERS, defaultRules, VARIATIONS_BY_STYLE } from './constants';
import type {
  BallConditions, BallSetup, BowlingRatings, BowlingStyle, FieldSetting, Ground, Hand, Kit, MatchConfig,
  Player, Team, TeamId,
} from './types';

let counter = 0;

export function makeBowling(style: BowlingStyle, overrides: Partial<BowlingRatings> = {}): BowlingRatings {
  const pace = style === 'fast' || style === 'fastMedium' || style === 'medium';
  const arm: Hand = style === 'leftArmOrthodox' || style === 'leftArmWrist' ? 'L' : 'R';
  return {
    style,
    arm,
    skill: 60,
    speedKph: style === 'fast' ? 144 : style === 'fastMedium' ? 135 : style === 'medium' ? 124 : 86,
    movement: 60,
    accuracy: 60,
    stamina: 60,
    variations: pace ? ['stock', 'outswing', 'inswing', 'slower'] : VARIATIONS_BY_STYLE[style].slice(0, 3),
    ...overrides,
  };
}

export function makePlayer(overrides: Partial<Player> = {}): Player {
  counter += 1;
  const id = overrides.id ?? `TST-${String(counter).padStart(2, '0')}`;
  return {
    id,
    teamId: 'ENG',
    name: `Test Player ${counter}`,
    shortName: `Player ${counter}`,
    role: 'allrounder',
    bats: 'R',
    batting: { vsPace: 55, vsSpin: 55, power: 55, aggression: 50 },
    bowling: makeBowling('fastMedium'),
    fielding: { catching: 60, ground: 60, throwing: 60, speed: 60, keeping: 0 },
    appearance: {
      skin: 2, hair: 'short', hairColour: 'darkBrown', facialHair: 'none', build: 'average', height: 'average',
      battingHeadwear: 'helmet', fieldingHeadwear: 'cap',
    },
    ...overrides,
  };
}

export const TEST_KIT: Kit = {
  shirt: '#1f4fbf', shirtAlt: '#f2c230', trousers: '#1f4fbf', trim: '#f2c230',
  cap: '#1f4fbf', helmet: '#1f4fbf', text: '#ffffff', pattern: 'shoulderBands',
};

export const TEST_WHITES: Kit = {
  shirt: '#f4f1e6', shirtAlt: '#f4f1e6', trousers: '#f4f1e6', trim: '#1f4fbf',
  cap: '#1f4fbf', helmet: '#1f4fbf', text: '#1f4fbf', pattern: 'plain',
};

/** A team of 16 sensible players: 6 batters, 1 keeper, 3 all-rounders, 6 bowlers (4 pace, 2 spin). */
export function makeTeam(id: TeamId = 'ENG', overrides: Partial<Team> = {}): Team {
  const squad: Player[] = [];
  const add = (n: number, p: Partial<Player>) => squad.push(makePlayer({ id: `${id}-${String(n).padStart(2, '0')}`, teamId: id, ...p }));
  for (let i = 1; i <= 6; i++) add(i, { role: 'batter', bowling: null, batting: { vsPace: 70, vsSpin: 65, power: 60, aggression: 50 }, bats: i % 3 === 0 ? 'L' : 'R' });
  add(7, { role: 'keeper', bowling: null, fielding: { catching: 75, ground: 65, throwing: 60, speed: 60, keeping: 75 } });
  for (let i = 8; i <= 10; i++) add(i, { role: 'allrounder', bowling: makeBowling(i === 10 ? 'offSpin' : 'medium') });
  for (let i = 11; i <= 14; i++) add(i, { role: 'bowler', batting: { vsPace: 25, vsSpin: 25, power: 40, aggression: 55 }, bowling: makeBowling(i === 11 ? 'fast' : 'fastMedium') });
  for (let i = 15; i <= 16; i++) add(i, { role: 'bowler', batting: { vsPace: 25, vsSpin: 30, power: 35, aggression: 50 }, bowling: makeBowling(i === 15 ? 'legSpin' : 'leftArmOrthodox') });
  return {
    id,
    name: `Testland ${id}`,
    code: id,
    colours: { primary: '#1f4fbf', secondary: '#f2c230', accent: '#ffffff' },
    kits: { oneDay: TEST_KIT, test: TEST_WHITES },
    squad,
    homeGroundId: 'test-ground',
    style: { spinBias: 0.4, batAggression: 0.5 },
    ...overrides,
  };
}

export function makeGround(overrides: Partial<Ground> = {}): Ground {
  return {
    id: 'test-ground',
    name: 'Test Oval',
    city: 'Testville',
    countryId: null,
    boundary: { straight: 68, square: 64 },
    pitch: 'flat',
    weather: ['sunny', 'overcast'],
    grass: '#3f8f3a',
    crowd: { colours: ['#c0392b', '#2980b9', '#f1c40f', '#ecf0f1'], density: 0.7 },
    landmark: 'clockTower',
    floodlights: true,
    ...overrides,
  };
}

export function makeConditions(overrides: Partial<BallConditions> = {}): BallConditions {
  return { pitch: 'flat', wear: 0, weather: 'sunny', light: 'day', ballAgeOvers: 0, ball: 'white', ...overrides };
}

/** An empty field (no fielders); fine for delivery-only tests. */
export function emptyField(): FieldSetting {
  return { preset: 'balanced', keeperUp: false, spots: [] };
}

export function makeBallSetup(overrides: Partial<BallSetup> = {}): BallSetup {
  const team = makeTeam('ENG');
  const opp = makeTeam('AUS');
  return {
    seed: 12345,
    format: 'oneDay',
    difficulty: 'firstClass',
    bowler: opp.squad[10]!,
    striker: team.squad[0]!,
    nonStriker: team.squad[1]!,
    keeper: opp.squad[6]!,
    field: emptyField(),
    ground: makeGround(),
    fromEnd: 'A',
    conditions: makeConditions(),
    bowlerFatigue: 0,
    freeHit: false,
    timing: { perfectS: 0.021, goodS: 0.056 },
    ...overrides,
  };
}

export function makeMatchConfig(overrides: Partial<MatchConfig> = {}): MatchConfig {
  const home = makeTeam('ENG');
  const away = makeTeam('AUS');
  const pickXi = (t: Team) => t.squad.slice(0, 11).map((p) => p.id);
  return {
    format: 'oneDay',
    overs: DEFAULT_ONE_DAY_OVERS,
    test: null,
    teams: ['ENG', 'AUS'],
    xi: [pickXi(home), pickXi(away)],
    groundId: 'test-ground',
    weather: 'sunny',
    light: 'day',
    difficulty: 'firstClass',
    human: 'ENG',
    seed: 1,
    rules: defaultRules('oneDay', DEFAULT_ONE_DAY_OVERS),
    ...overrides,
  };
}
