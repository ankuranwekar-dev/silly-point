/**
 * Silly Point: shared contracts.
 *
 * OWNED BY THE ORCHESTRATOR. Builders must not edit anything in src/core/.
 * If a type here is wrong or missing, say so under "Contract change requests"
 * in your report, and work around it locally until it is changed.
 *
 * ─── The ball frame (all simulation geometry), in metres ─────────────────────
 *   origin  = middle of the pitch, at ground level
 *   +y      = towards the striker. The ball travels from y ≈ -10 (bowler's end)
 *             to y ≈ +10 (striker's end). The bowler's stumps are at y = -HALF_PITCH,
 *             the striker's stumps at y = +HALF_PITCH.
 *   +x      = screen right, as seen by the delivery camera standing behind the bowler
 *   +z      = up
 * For a right-handed striker the OFF side is -x and the LEG side is +x; for a
 * left-hander it is mirrored. Use offSign()/legSign() from constants.ts.
 * The frame is re-based every ball: whichever end the bowler runs in from is -y.
 * `BallSetup.fromEnd` says which physical end that is, for the renderer.
 *
 * ─── Time ─────────────────────────────────────────────────────────────────────
 * The simulation runs in fixed steps of SIM_DT = 1/SIM_HZ seconds of *match* time.
 * Tick 0 is the moment of release. Game speed (slow motion) is applied by the
 * caller deciding how many ticks to run per real frame; the sim never sees it.
 */

// ─── Basics ───────────────────────────────────────────────────────────────────

/** Colour as '#rrggbb'. */
export type Hex = `#${string}`;
export interface Vec2 { x: number; y: number }
export interface Vec3 { x: number; y: number; z: number }

export type Hand = 'R' | 'L';

/**
 * Screen-relative 8-way direction from the D-pad / arrow keys, as seen from the
 * delivery camera. N = up the screen (straight back past the bowler),
 * E = screen right. null = neutral (no direction held).
 */
export type Dir8 = 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW' | null;

export type TeamId = 'AFG' | 'AUS' | 'BAN' | 'ENG' | 'IND' | 'IRE' | 'NZ' | 'PAK' | 'SA' | 'SL' | 'WI' | 'ZIM';
export type Format = 'oneDay' | 'test';
export type Difficulty = 'club' | 'firstClass' | 'international';

// ─── People ───────────────────────────────────────────────────────────────────

export type Role = 'batter' | 'keeper' | 'allrounder' | 'bowler';

export type BowlingStyle =
  | 'fast' | 'fastMedium' | 'medium'          // pace (either arm)
  | 'offSpin' | 'legSpin'                      // right-arm spin
  | 'leftArmOrthodox' | 'leftArmWrist';        // left-arm spin

/**
 * Deliveries. Which ones a bowler may have is fixed per style by
 * VARIATIONS_BY_STYLE in constants.ts; the label shown depends on style
 * (VARIATION_LABEL). Direction conventions for the physics:
 *  - 'outswing' / 'inswing' are relative to the CURRENT STRIKER (outswing moves
 *    towards the striker's off side, whichever hand they bat with).
 *  - Spin and cutters are fixed by the bowler's action, not the striker:
 *    'stock' for offSpin and leftArmWrist, 'offCutter', and 'googly' for legSpin
 *    turn towards +x; 'stock' for legSpin and leftArmOrthodox, 'legCutter', and
 *    'googly' for leftArmWrist turn towards -x.
 *  - For pace bowlers 'stock' is a seam-up ball with small random deviation.
 */
export type Variation =
  | 'stock'
  | 'outswing' | 'inswing' | 'offCutter' | 'legCutter' | 'slower' | 'effort'
  | 'armBall' | 'topSpinner' | 'flighted' | 'quicker' | 'googly' | 'slider';

export type SkinTone = 0 | 1 | 2 | 3 | 4 | 5; // light → dark; art owns the actual colours
export type HairStyle = 'shaved' | 'short' | 'crop' | 'curly' | 'wavy' | 'long' | 'mullet' | 'receding' | 'bald';
export type HairColour = 'black' | 'darkBrown' | 'brown' | 'blond' | 'ginger' | 'grey';
export type FacialHair = 'none' | 'stubble' | 'moustache' | 'beard' | 'goatee';

export interface Appearance {
  skin: SkinTone;
  hair: HairStyle;
  hairColour: HairColour;
  facialHair: FacialHair;
  build: 'slim' | 'average' | 'stocky';
  height: 'short' | 'average' | 'tall';
  /** What they wear on their head when batting against pace; most wear a helmet. */
  battingHeadwear: 'helmet' | 'cap';
  /** What they wear in the field. */
  fieldingHeadwear: 'cap' | 'sunhat' | 'none';
}

/** All ratings are 0–99. 50 is an ordinary international player. */
export interface BattingRatings {
  vsPace: number;
  vsSpin: number;
  /** How far and hard they hit (boundary potential). */
  power: number;
  /** Natural tempo: 0 = blocker, 99 = slogger. The CPU uses it; it also nudges risk. */
  aggression: number;
}

export interface BowlingRatings {
  style: BowlingStyle;
  arm: Hand;
  /** Overall craft: control of variations, setting batters up, meter sweet-zone width. */
  skill: number;
  /** Stock-ball speed in km/h at full freshness (pace 118–152, spin 72–98). */
  speedKph: number;
  /** Swing/seam for pace, turn for spin. */
  movement: number;
  accuracy: number;
  stamina: number;
  /** Deliveries this bowler has; always includes 'stock'; subset of VARIATIONS_BY_STYLE[style]. */
  variations: Variation[];
}

export interface FieldingRatings {
  catching: number;
  ground: number;
  throwing: number;
  /** Running speed, also used between the wickets. */
  speed: number;
  /** Only meaningful for keepers; 0 for everyone else. */
  keeping: number;
}

export interface Player {
  /** Stable id, e.g. 'IND-07'. Unique across all teams. */
  id: string;
  teamId: TeamId;
  /** Full invented name, e.g. "Arjun Malhotra". */
  name: string;
  /** For graphics, max 12 characters, e.g. "A. Malhotra" or "Malhotra". */
  shortName: string;
  role: Role;
  bats: Hand;
  batting: BattingRatings;
  /** null for players who never bowl (keepers, specialist batters may still have a part-time bowl). */
  bowling: BowlingRatings | null;
  fielding: FieldingRatings;
  appearance: Appearance;
}

// ─── Teams, kits, grounds ─────────────────────────────────────────────────────

export type KitPattern =
  | 'plain' | 'shoulderBands' | 'diagonalSash' | 'chevrons'
  | 'pinstripes' | 'sidePanels' | 'splash' | 'halves';

export interface Kit {
  shirt: Hex;
  /** Second shirt colour, used by the pattern. */
  shirtAlt: Hex;
  trousers: Hex;
  /** Collar, cuffs, piping. */
  trim: Hex;
  cap: Hex;
  helmet: Hex;
  /** Shirt name/number text colour, readable on `shirt`. */
  text: Hex;
  pattern: KitPattern;
}

export interface Team {
  id: TeamId;
  /** Real country name as used in cricket, e.g. "West Indies". */
  name: string;
  /** 2–3 letter code shown in graphics; equals id. */
  code: string;
  colours: { primary: Hex; secondary: Hex; accent: Hex };
  kits: { oneDay: Kit; test: Kit };
  /** 16 players. The default XI is the first 11 in batting order. */
  squad: Player[];
  homeGroundId: string;
  /** Flavour used by AI and team selection. 0–1. */
  style: { spinBias: number; batAggression: number };
}

export type PitchType = 'green' | 'flat' | 'dusty' | 'cracked';
export type Weather = 'sunny' | 'overcast' | 'humid';
export type Light = 'day' | 'floodlights';

export type LandmarkId =
  | 'clockTower' | 'palmTrees' | 'hills' | 'oldPavilion' | 'harbourCranes'
  | 'mountains' | 'grassBank' | 'bigScreen' | 'treeLine' | 'lighthouse' | 'waterTower' | 'floodlightPylons';

export interface Ground {
  id: string;
  /** Invented name, e.g. "Harbourside Oval". Never a real stadium. */
  name: string;
  /** Invented or generic place name. */
  city: string;
  /** Home nation, or null for the neutral World Cup final venue. */
  countryId: TeamId | null;
  /** Boundary as an ellipse around the pitch centre, in metres (legal range 59–82). */
  boundary: { straight: number; square: number };
  pitch: PitchType;
  /** Weather to pick from for this ground, most likely first. */
  weather: Weather[];
  grass: Hex;
  crowd: { colours: Hex[]; density: number /* 0–1 */ };
  landmark: LandmarkId;
  /** Whether day-night games are possible here. */
  floodlights: boolean;
}

// ─── Fields ───────────────────────────────────────────────────────────────────

export type FieldPreset = 'attacking' | 'balanced' | 'defensive';

export interface FielderSpot {
  playerId: string;
  /** Ball frame position, already mirrored for the striker's hand. */
  pos: Vec2;
  /** Conventional name, e.g. 'first slip', 'deep mid-wicket'. */
  position: string;
}

export interface FieldSetting {
  preset: FieldPreset;
  /** Keeper standing up to the stumps (usual for spin), otherwise back. */
  keeperUp: boolean;
  /** The nine fielders other than bowler and keeper. */
  spots: FielderSpot[];
}

// ─── One ball: inputs ─────────────────────────────────────────────────────────

/** What the bowling side decided. Built at the moment of release. */
export interface DeliveryPlan {
  bowlerId: string;
  variation: Variation;
  side: 'over' | 'round';
  /**
   * Intended pitching point in the ball frame. y runs from about -1 (very short)
   * to about +9.4 (yorker, on the popping crease); a good length for pace is
   * about y = +4.5. x is the line: 0 = middle stump.
   */
  target: Vec2;
  /**
   * Rhythm-meter result, -1..+1. 0 = perfect. Negative = tapped early, positive =
   * late. The meter's sweet zone half-width comes from PhysicsApi.sweetZone().
   */
  releaseError: number;
}

export type ShotButton = 'ground' | 'loft' | 'defend';

/** The batter pressed a shot button. No ShotInput at all means a leave. */
export interface ShotInput {
  /** Ticks since release when the button went down (calibrated for input lag). */
  tick: number;
  dir: Dir8;
  button: ShotButton;
}

export interface RunCall {
  /** Ticks since release. */
  tick: number;
  call: 'run' | 'back';
}

export type ShotId =
  | 'leave' | 'blockFront' | 'blockBack'
  | 'straightDrive' | 'coverDrive' | 'onDrive' | 'squareDrive'
  | 'backFootPunch' | 'backFootDrive'
  | 'squareCut' | 'lateCut' | 'upperCut' | 'dab'
  | 'pull' | 'hook' | 'flick' | 'glance'
  | 'sweep' | 'reverseSweep' | 'slogSweep'
  | 'loftedStraight' | 'loftedCover' | 'loftedOn' | 'slog' | 'ramp';

export type TimingGrade = 'perfect' | 'good' | 'early' | 'late' | 'veryEarly' | 'veryLate';
export type EdgeKind = 'thin' | 'thick' | 'inside' | 'top' | 'bottom';
export type NoBallReason = 'overstep' | 'highFullToss' | 'overHead';
export type DismissalKind = 'bowled' | 'caught' | 'lbw' | 'runOut' | 'stumped' | 'hitWicket';

/** Everything the deterministic sim needs to play one ball. */
export interface BallSetup {
  /** Per-ball seed: hashSeed(matchSeed, inningsNumber, ballSequence). */
  seed: number;
  format: Format;
  difficulty: Difficulty;
  bowler: Player;
  striker: Player;
  nonStriker: Player;
  keeper: Player;
  field: FieldSetting;
  ground: Ground;
  /** Which physical end the bowler runs in from ('A' is the end at -y in the ground's own layout). */
  fromEnd: 'A' | 'B';
  conditions: BallConditions;
  /** 0 = fresh, 1 = exhausted. */
  bowlerFatigue: number;
  freeHit: boolean;
  /**
   * Contact timing windows in MATCH-time seconds (half-widths).
   * The caller converts DIFFICULTY[d].timing*Ms × gameSpeed. CPU batters use the same windows.
   */
  timing: { perfectS: number; goodS: number };
}

export interface BallConditions {
  pitch: PitchType;
  /** 0 = fresh pitch, 1 = day-five dust bowl. */
  wear: number;
  weather: Weather;
  light: Light;
  /** Overs since this ball was new. */
  ballAgeOvers: number;
  ball: 'red' | 'white';
}

// ─── One ball: what happened ──────────────────────────────────────────────────

/**
 * A timeline of facts about one ball, in order. Used for commentary, replays,
 * the third umpire and stats. `t` is the tick (ticks since release).
 */
export type BallEvent =
  | { t: number; kind: 'release'; speedKph: number; variation: Variation }
  | { t: number; kind: 'noBall'; reason: NoBallReason }
  | { t: number; kind: 'pitched'; at: Vec2 }
  | { t: number; kind: 'shot'; shot: ShotId; timing: TimingGrade }
  | { t: number; kind: 'middled' }
  | { t: number; kind: 'edged'; edge: EdgeKind }
  | { t: number; kind: 'beaten' }
  | { t: number; kind: 'hitPad' }
  | { t: number; kind: 'hitBody' }
  | { t: number; kind: 'hitStumps'; by: 'ball' | 'batter' }
  | { t: number; kind: 'keeperTake'; clean: boolean }
  | { t: number; kind: 'wide' }
  | { t: number; kind: 'appeal'; for: DismissalKind }
  | { t: number; kind: 'decision'; out: boolean; for: DismissalKind; reviewed: boolean }
  | { t: number; kind: 'fielded'; fielderId: string; clean: boolean; diving: boolean }
  | { t: number; kind: 'dropped'; fielderId: string }
  | { t: number; kind: 'caught'; fielderId: string; difficulty: number /* 0–1 */ }
  | { t: number; kind: 'throw'; fielderId: string; to: 'battingEnd' | 'bowlingEnd' }
  | { t: number; kind: 'directHit' }
  | { t: number; kind: 'overthrow'; runs: number }
  | { t: number; kind: 'runCompleted'; runs: number }
  | { t: number; kind: 'nearRunOut'; playerId: string; marginM: number }
  | { t: number; kind: 'boundary'; runs: 4 | 6 }
  | { t: number; kind: 'dead' };

export interface WicketFact {
  kind: DismissalKind;
  playerOutId: string;
  /** Catcher, run-out thrower/breaker, or keeper for stumpings. */
  fielderId: string | null;
  /** For run outs and stumpings: which end's wicket was broken. */
  brokenAt: 'battingEnd' | 'bowlingEnd' | null;
}

/**
 * The physical facts of one completed ball, produced by the sims and fed to
 * the rules engine's applyBall(). The rules engine (not the sim) decides what
 * the facts mean: e.g. a 'bowled' on a free hit is not out; runs run on a wide
 * count as wides; who is on strike next.
 */
export interface BallOutcome {
  bowlerId: string;
  strikerId: string;
  nonStrikerId: string;
  extra: 'none' | 'wide' | 'noBall';
  noBallReason: NoBallReason | null;
  /** What the ball touched first at the striker's end. */
  contact: 'bat' | 'pad' | 'body' | 'none';
  /** Runs physically completed by running (including after overthrows). */
  completedRuns: number;
  /** 4 or 6 if the ball reached the rope, else 0. */
  boundary: 0 | 4 | 6;
  /** How running/boundary runs are scored when not off the bat. Ignored for wides. */
  runsType: 'bat' | 'byes' | 'legByes';
  wicket: WicketFact | null;
  speedKph: number;
  events: BallEvent[];
}

// ─── Match ────────────────────────────────────────────────────────────────────

export interface TestLength {
  days: number;
  oversPerDay: number;
  /** Follow-on can be enforced when the lead after the first two innings is at least this. */
  followOnMargin: number;
  /** A new ball becomes available after this many overs of an innings. */
  newBallOvers: number;
}

export interface MatchRules {
  freeHit: boolean;
  fieldingRestrictions: boolean;
  /** One-day ties (knockout games only) go to a Super Over. */
  superOver: boolean;
  /** One-day maximum overs per bowler; null = unlimited (Tests). */
  maxOversPerBowler: number | null;
}

export interface MatchConfig {
  format: Format;
  /** One-day only: overs per innings. null for Tests. */
  overs: number | null;
  /** Tests only. */
  test: TestLength | null;
  /** [home, away]. */
  teams: [TeamId, TeamId];
  /** Each side's playing XI as player ids, in batting order. */
  xi: [string[], string[]];
  groundId: string;
  weather: Weather;
  light: Light;
  difficulty: Difficulty;
  /** Which side the human controls; null = CPU vs CPU (attract mode, simulated matches). */
  human: TeamId | null;
  seed: number;
  rules: MatchRules;
}

export interface Toss {
  winner: TeamId;
  elected: 'bat' | 'bowl';
}

export interface BatterCard {
  playerId: string;
  runs: number;
  balls: number;
  fours: number;
  sixes: number;
  status: 'yetToBat' | 'batting' | 'out' | 'notOut';
  dismissal: { kind: DismissalKind; bowlerId: string | null; fielderId: string | null } | null;
}

export interface BowlerCard {
  playerId: string;
  /** Legal balls bowled; overs = Math.floor(balls / 6) + '.' + balls % 6. */
  balls: number;
  maidens: number;
  runs: number;
  wickets: number;
  wides: number;
  noBalls: number;
}

export interface FallOfWicket {
  wicket: number;
  runs: number;
  playerOutId: string;
  /** Legal balls in the innings at the fall. */
  balls: number;
}

export interface Partnership {
  wicket: number; // 1 = opening stand
  batterA: string;
  batterB: string;
  runs: number;
  balls: number;
}

/** One ball as recorded in the innings log. */
export interface BallRecord {
  /** 0-based over index and 1-based legal ball number within it (extras repeat the number). */
  over: number;
  ball: number;
  legal: boolean;
  outcome: BallOutcome;
  /** Total runs this delivery added to the team score, including extras. */
  runs: number;
}

export interface InningsState {
  /** 1–4. */
  number: number;
  battingTeam: TeamId;
  bowlingTeam: TeamId;
  battingOrder: string[];
  runs: number;
  wickets: number;
  /** Legal balls bowled. */
  balls: number;
  extras: { wides: number; noBalls: number; byes: number; legByes: number };
  batters: BatterCard[];
  bowlers: BowlerCard[];
  strikerId: string | null;
  nonStrikerId: string | null;
  currentBowlerId: string | null;
  /** Bowler of the previous over, who may not bowl the next one. */
  lastOverBowlerId: string | null;
  fallOfWickets: FallOfWicket[];
  partnerships: Partnership[];
  log: BallRecord[];
  /** Runs needed to win, when chasing. */
  target: number | null;
  /** The next legal delivery is a free hit. */
  freeHit: boolean;
  /** Overs bowled with the current ball (resets when a new ball is taken). */
  ballAgeOvers: number;
  followOn: boolean;
  closed: boolean;
  closeReason: 'allOut' | 'overs' | 'target' | 'declared' | 'time' | null;
}

export interface TestClock {
  day: number;          // 1-based
  session: 1 | 2 | 3;   // morning, afternoon, evening
  /** Legal balls bowled today. */
  ballsToday: number;
}

export interface MatchResult {
  kind: 'won' | 'tie' | 'draw';
  winner: TeamId | null;
  /** e.g. { runs: 23 }, { wickets: 4 }, { innings: true, runs: 51 }. */
  margin: { runs?: number; wickets?: number; innings?: boolean } | null;
  /** Ready-made text, e.g. "India won by 4 wickets". */
  summary: string;
  playerOfMatchId: string | null;
}

export interface MatchState {
  config: MatchConfig;
  toss: Toss | null;
  innings: InningsState[];
  /** Index into innings[]; -1 before the first ball. */
  current: number;
  status: 'notStarted' | 'inProgress' | 'inningsBreak' | 'finished';
  /** Tests only. */
  clock: TestClock | null;
  result: MatchResult | null;
  /** Total deliveries simulated in the match (legal or not); feeds per-ball seeds. */
  sequence: number;
}

// ─── Module APIs (implemented by builders; consumed by later tasks) ───────────

/**
 * A straight-alpha RGBA image, produced by src/art without any DOM.
 * The engine turns it into a canvas once and caches it.
 */
export interface PixelImage {
  width: number;
  height: number;
  /** width*height*4 bytes, RGBA, straight (non-premultiplied) alpha. */
  data: Uint8ClampedArray;
  /** The point that is placed at the draw position (e.g. between the feet). */
  anchorX: number;
  anchorY: number;
}

/** Ball state the renderer draws each tick. */
export interface BallState {
  pos: Vec3;
  vel: Vec3;
  /** Spin axis × rate (rad/s); informative only. */
  spin: Vec3;
  phase: 'flight' | 'bounced' | 'struck' | 'rolling' | 'dead';
  bounces: number;
}

export type BatterAnim =
  | 'stance' | 'nonStriker' | 'leave' | 'blockFront' | 'blockBack'
  | 'driveStraight' | 'driveCover' | 'driveOn' | 'punchBack'
  | 'cut' | 'lateCut' | 'upperCut' | 'pull' | 'hook' | 'flick' | 'glance'
  | 'sweep' | 'reverseSweep' | 'slogSweep'
  | 'loftStraight' | 'loftOff' | 'loftLeg' | 'ramp'
  | 'hitOnPad' | 'bowledReact' | 'run' | 'celebrate' | 'walkOff';
export type BowlerAnim = 'idle' | 'runUp' | 'delivery' | 'followThrough' | 'appeal' | 'celebrate' | 'walkBack';
export type KeeperAnim = 'stance' | 'crouch' | 'take' | 'diveLeft' | 'diveRight' | 'stumping' | 'appeal' | 'celebrate';
export type FielderAnim = 'idle' | 'walkIn' | 'run' | 'dive' | 'pickUp' | 'throw' | 'catchHigh' | 'catchLow' | 'celebrate' | 'appeal';
export type UmpireAnim = 'idle' | 'out' | 'four' | 'six' | 'wide' | 'noBall' | 'bye' | 'legBye' | 'deadBall';

/** What the batter sprite should be doing this tick, driven by the physics. */
export interface BatterCue {
  anim: BatterAnim;
  /** 0..1 through the animation. */
  progress: number;
  foot: 'front' | 'back';
}

/**
 * One live delivery, from release until the ball is dead or handed to the field sim.
 * Deterministic: the same setup, plan and shot input give identical results.
 */
export interface DeliveryRun {
  readonly setup: BallSetup;
  readonly plan: DeliveryPlan;
  /** Ticks since release. */
  readonly tick: number;
  readonly ball: BallState;
  readonly batter: BatterCue;
  readonly keeper: { anim: KeeperAnim; progress: number; pos: Vec2 };
  /** Where the ball pitched, once it has. */
  readonly pitchedAt: Vec2 | null;
  /** Where it will pitch (known at release); drives the Club-difficulty landing marker. */
  readonly predictedPitch: Vec2;
  /** Tick at which the ball reaches the striker's contact zone (for CPU batters and assists). */
  readonly arrivalTick: number;
  readonly speedKph: number;
  readonly noBall: NoBallReason | null;
  readonly events: readonly BallEvent[];
  /** Feed the batter's shot. The first call wins; later calls are ignored. */
  shot(input: ShotInput): void;
  /** Advance one tick (SIM_DT of match time). */
  step(): void;
  readonly done: boolean;
  readonly result: DeliveryResult | null;
}

export interface DeliveryResult {
  /** 'dead': the ball is over at the striker's end. 'inPlay': hand `ball` to the field sim. */
  state: 'dead' | 'inPlay';
  tick: number;
  ball: BallState;
  extra: 'none' | 'wide' | 'noBall';
  noBallReason: NoBallReason | null;
  contact: 'bat' | 'pad' | 'body' | 'none';
  edge: EdgeKind | null;
  shot: ShotId | null;
  timing: TimingGrade | null;
  /** Bowled, LBW, stumped or hit wicket are decided here. Catches are decided by the field sim. */
  wicket: WicketFact | null;
  speedKph: number;
  events: BallEvent[];
}

export interface PhysicsApi {
  createDelivery(setup: BallSetup, plan: DeliveryPlan): DeliveryRun;
  /** Half-width of the rhythm meter's sweet zone in meter units (the meter spans -1..+1). */
  sweetZone(bowler: Player, fatigue: number, variation: Variation): number;
  /** Advance a ball that is loose in the field (airborne, bouncing or rolling) by dt seconds. */
  stepFreeBall(ball: BallState, ground: Ground, dt: number): BallState;
}

// Audio
export type TrackId = 'title' | 'menu' | 'prematch' | 'inningsBreak' | 'worldCup' | 'win' | 'loss' | 'trophy';
export type SfxId =
  | 'batClean' | 'batBig' | 'batEdge' | 'batBlock' | 'swish' | 'bounce' | 'padThud' | 'bodyThud'
  | 'stumps' | 'catch' | 'gloveTake' | 'throw' | 'ropeThud' | 'footsteps'
  | 'uiMove' | 'uiSelect' | 'uiBack' | 'uiError' | 'meterTick' | 'meterHit' | 'meterMiss'
  | 'replayWipe' | 'sting' | 'speedGun' | 'scoreTick' | 'thirdUmpireOut' | 'thirdUmpireNotOut';
export type CrowdCue = 'appeal' | 'boundary' | 'six' | 'wicket' | 'groan' | 'cheer' | 'applause' | 'gasp';

export interface AudioApi {
  /** Call from a user gesture (PRESS START). Safe to call repeatedly. */
  unlock(): Promise<void>;
  readonly unlocked: boolean;
  playMusic(track: TrackId, opts?: { loop?: boolean; fadeInMs?: number }): void;
  stopMusic(fadeOutMs?: number): void;
  sfx(id: SfxId, opts?: { volume?: number; pan?: number; pitch?: number }): void;
  /** Background crowd level 0..1 (tension). */
  setCrowd(level: number): void;
  crowd(cue: CrowdCue, intensity?: number): void;
  setVolumes(v: Partial<Settings['volume']>): void;
}

// Commentary
export type CommentaryKey =
  | 'dot' | 'defended' | 'left' | 'beaten' | 'single' | 'twoOrThree' | 'four' | 'six'
  | 'edgeSafe' | 'dropped' | 'misfield' | 'greatFielding' | 'overthrows' | 'quickSingle' | 'nearRunOut' | 'directHit'
  | 'wicketBowled' | 'wicketCaught' | 'wicketCaughtBehind' | 'wicketLbw' | 'wicketRunOut' | 'wicketStumped' | 'wicketHitWicket'
  | 'appealTurnedDown' | 'wide' | 'noBall' | 'freeHit' | 'byes' | 'legByes'
  | 'bouncer' | 'yorker' | 'bigTurn' | 'bigSwing' | 'fastBall'
  | 'maiden' | 'overComplete' | 'fifty' | 'hundred' | 'fiveWickets' | 'hatTrickBall' | 'duck'
  | 'partnership50' | 'partnership100' | 'newBatter' | 'bowlingChange'
  | 'inningsStart' | 'inningsEnd' | 'chaseStart' | 'needRunsLate' | 'closeFinish'
  | 'matchWon' | 'matchTied' | 'matchDrawn'
  | 'toss' | 'declaration' | 'followOn' | 'newBall' | 'lunch' | 'tea' | 'stumpsDay';

/**
 * Placeholders that may appear in a line: {batter} {bowler} {fielder} {team} {opponent}
 * {runs} {score} {wickets} {overs} {target} {need} {balls} {speed} {ground}.
 * A line is at most 110 characters so it fits two caption rows.
 */
export interface CommentaryLine {
  text: string;
  by: 'veteran' | 'excitable' | 'either';
}

export interface Commentator {
  id: 'veteran' | 'excitable';
  name: string;
  bio: string;
}

// Settings (persisted)
export type Action =
  | 'up' | 'down' | 'left' | 'right'
  | 'a' | 'b' | 'c'
  | 'run' | 'back' | 'pause' | 'replay';

export interface Settings {
  version: 1;
  volume: { master: number; music: number; sfx: number; crowd: number };
  difficulty: Difficulty;
  /** Delivery speed as a fraction of real time, 0.5–1.0. */
  gameSpeed: number;
  /** Measured by the timing calibration; subtracted from input timestamps. */
  inputLagMs: number;
  crt: boolean;
  commentary: 'captions' | 'voice' | 'off';
  touchControls: 'auto' | 'always' | 'never';
  haptics: boolean;
  /** KeyboardEvent.code values per action. */
  keys: Record<Action, string[]>;
}
