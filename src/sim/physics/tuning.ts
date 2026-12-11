/**
 * Every physics coefficient lives here. `TUNING` is a flat bag of numbers so a
 * debug panel can list and edit it live; the tables below it are keyed by
 * variation / pitch / shot. Nothing in this folder hard-codes a gameplay number.
 *
 * Units: metres, seconds, m/s, radians unless a name says otherwise (Deg, Kph).
 * Ball frame: +y towards the striker, +x screen right from behind the bowler.
 */
import type { BowlingStyle, PitchType, ShotId, Variation, Weather } from '../../core/types';

export const TUNING = {
  // ── Release point ───────────────────────────────────────────────────────────
  /** y of the release point, just behind the bowler's popping crease. */
  releaseY: -8.7,
  /** Release x by arm and side (ball frame). A right-armer's arm is over x = -0.35. */
  releaseXRightOver: -0.35,
  releaseXRightRound: 0.75,
  releaseXLeftOver: 0.35,
  releaseXLeftRound: -0.75,

  // ── Speed ───────────────────────────────────────────────────────────────────
  /** Fraction of pace lost at fatigue 1. */
  fatigueSpeedLoss: 0.08,
  /** Fraction of pace lost at the worst meter tap. */
  meterSpeedLoss: 0.05,

  // ── Aim scatter (metres, one standard deviation) ────────────────────────────
  /** Line scatter of a perfect tap by a perfectly accurate bowler. Tiny on purpose. */
  scatterLineBase: 0.01,
  /** Extra line scatter at accuracy 0, scaled by (1 - accuracy/99)^scatterAccuracyExp. */
  scatterLineAccuracy: 0.34,
  scatterAccuracyExp: 1.15,
  /** Length scatter is line scatter times this (length is harder to hold). */
  scatterLengthFactor: 1.6,
  /** Inside the sweet zone scatter grows from 1x (dead centre) to this at the zone's edge. */
  scatterZoneEdgeGain: 1.6,
  /** Extra line / length scatter per unit of "excess" (0 at the zone edge, 1 at the meter end). */
  scatterExcessLine: 0.7,
  scatterExcessLength: 1.1,
  /** A tap outside the zone shifts the pitch point: early is full and wide, late is short. */
  earlyFullBias: 1.6,
  earlyWideBias: 0.75,
  lateShortBias: 2.2,
  /** Bounds the aim point may take, so a bad solve can't send the ball into orbit. */
  aimYMin: -3,
  aimYMax: 9.8,
  aimXMax: 2.6,

  // ── No-balls ────────────────────────────────────────────────────────────────
  /** Chance of overstepping on any ball. */
  overstepBase: 0.004,
  /** Added chance at the very end of the meter on the late side (grows with excess squared). */
  overstepLateGain: 0.4,
  /** Full toss at the popping crease above this is a no-ball (pace). */
  highFullTossPace: 1.0,
  /** Same for spinners, who legitimately bowl flighted full tosses. */
  highFullTossSpin: 1.25,
  /** The ball passing the striker above this is a no-ball (bouncer over the head). */
  overHeadHeight: 1.85,

  // ── Flight ──────────────────────────────────────────────────────────────────
  /** Quadratic drag, a = -k |v| v. 0.0063 is a cricket ball (Cd ~0.4). */
  dragK: 0.0063,
  /** Sideways deviation at the striker's crease of a full-strength swing delivery, metres. */
  swingDispFull: 0.45,
  /** y at which the swing envelope reaches its full value; before it the envelope is (progress)^2. */
  swingRefY: 9.0,
  /** Ball-age curve: full swing until this many overs, falling linearly to swingAgeFloor by the second. */
  swingAgeFullOvers: 15,
  swingAgeEndOvers: 35,
  swingAgeFloor: 0.2,
  /** Swing multipliers by weather. */
  swingSunny: 0.85,
  swingOvercast: 1.35,
  swingHumid: 1.2,
  /** Floodlight evenings help the ball a touch. */
  swingFloodlights: 1.1,
  /** Movement rating floor: movement 0 still keeps this fraction of swing. */
  swingMovementFloor: 0.25,
  /** The white ball swings a little less than the red. */
  swingWhiteBall: 0.9,

  // ── Bounce ──────────────────────────────────────────────────────────────────
  /** Sideways velocity change of a stock turner at movement 99 on a fully dry, fully worn pitch. */
  turnBase: 1.8,
  /** Movement rating floor for turn. */
  turnMovementFloor: 0.2,
  /** Wear multiplies turn by (turnWearFloor + turnWearGain * wear). */
  turnWearFloor: 0.55,
  turnWearGain: 0.9,
  /** Sideways velocity change of a cutter at movement 99, before the pitch's cutter gain. */
  cutterBase: 3.0,
  /** New ball seams more: seam strength = floor + (1-floor) * swing-age factor. */
  seamNewBallFloor: 0.4,
  /** Pace movement rating floor for seam. */
  seamMovementFloor: 0.35,
  /** Seam deviation applies to spinners at this fraction. */
  seamSpinFraction: 0.3,
  /** Restitution lost per unit of pitch wear (dusty and cracked take the bigger loss). */
  wearRestitutionLoss: 0.05,
  /** Beyond this y the ball is on grass, not the pitch strip. */
  pitchStripEndY: 10.6,
  /** Ball bounces on grass: restitution and horizontal retention. */
  grassRestitution: 0.35,
  grassSkid: 0.85,
  /** Below this bounce speed the ball stops bouncing and rolls. */
  restSpeed: 1.1,
  /** Rolling friction deceleration (m/s^2) and the share of air drag that still applies on the ground. */
  rollDecel: 1.8,
  rollDragShare: 0.8,
  /** A ball slower than this is dead. */
  stopSpeed: 0.12,

  // ── Sweet zone (rhythm meter half-width, meter units) ───────────────────────
  sweetMin: 0.06,
  sweetMax: 0.22,
  /** Sweet zone shrinks by this fraction at fatigue 1. */
  sweetFatigueLoss: 0.35,

  // ── Batter geometry ─────────────────────────────────────────────────────────
  /** Contact plane offsets from the striker's popping crease (towards the bowler is negative y). */
  frontFootPlane: -0.6,
  backFootPlane: 0.3,
  /** Pitching beyond this y means the front foot, below shortBelow the back foot, between the shot decides. */
  footFrontAbove: 5.6,
  footBackBelow: 4.2,
  /** Length buckets for the shot table: short below goodFrom, good below fullFrom, full below fullTossFrom. */
  goodFrom: 4.2,
  fullFrom: 5.6,
  fullTossFrom: 8.1,
  /** Where the legs / body are relative to the stump line (towards leg is positive), per batter. */
  padCentreX: 0.08,
  padHalfWidth: 0.09,
  padTop: 0.55,
  /** Per-ball random jitter on pad position (std dev). */
  padJitter: 0.08,
  /** How far behind the contact plane the pad sits (so the bat is in front of the pad). */
  padBehindPlane: 0.2,
  /** Pad y when the batter is still in his stance (a leave). */
  padYStance: 8.84,
  bodyCentreX: 0.1,
  bodyHalfWidth: 0.24,
  bodyTop: 1.9,
  /** A ball striking the body below this height can still be LBW (thigh, hip). */
  lbwBodyMaxZ: 0.95,
  /** Umpire's margin: a projected path must clear the stump edges by this much to give out. */
  lbwMargin: 0.02,
  /** An appeal is made when the projected path would hit with this much to spare (negative = loose). */
  lbwAppealMargin: -0.05,
  /** One-day wide guideline is WIDE_LINE_ONEDAY; Tests use WIDE_LINE_TEST off side and this on the leg side. */
  wideLegTest: 1.05,

  // ── Swing of the bat ────────────────────────────────────────────────────────
  /** Ticks from the button press to the contact frame (about 0.11 s at 240 Hz). */
  swingTicks: 26,
  /** The ball can be met at most this many ticks before / after it crosses the contact plane. */
  contactEarlyCapTicks: 14,
  contactLateCapTicks: 6,
  /** Follow-through length in ticks, for the animation. */
  followThroughTicks: 40,
  /** Fraction of the animation at which the bat meets the ball. */
  contactFrame: 0.45,
  /** Leave animation length in ticks. */
  leaveTicks: 36,
  /** Timing grade windows: early/late up to this multiple of the 'good' half-window. */
  gradeOuterFactor: 2.2,

  // ── Contact odds ────────────────────────────────────────────────────────────
  /** Timing quality at the edge of perfect, of good, of the early/late band, and beyond. */
  tqPerfectEdge: 0.96,
  tqGoodEdge: 0.8,
  tqOuterEdge: 0.42,
  tqBeyond: 0.05,
  /** m = tq * (suitFloor + (1-suitFloor)*suit) * skill * late. */
  suitFloor: 0.3,
  /** Late-movement penalty: movement of this many metres removes lateMovementMax of quality. */
  lateMovementRef: 0.6,
  lateMovementMax: 0.55,
  /** Batter rating minus bowler skill swings quality by this much per 99 points. */
  skillGain: 0.45,
  /** Clean chance rises from 0 at cleanLow to 1 at cleanHigh (m units), capped at cleanCap. */
  cleanLow: 0.45,
  cleanHigh: 0.95,
  cleanCap: 0.97,
  /** Of the non-clean remainder, the share that is an edge rather than a miss: edgeBase + edgeSlope*m. */
  edgeBase: 0.12,
  edgeSlope: 0.75,
  edgeMax: 0.8,
  /** Defence is safer: quality bonus, and misses shrink by this factor. */
  defendBonus: 0.22,
  defendMissScale: 0.55,
  /** Lofted shots are harder to time. */
  loftQualityScale: 0.92,
  /** A leave can never be edged; bowled and LBW still apply to the natural path. */

  // ── Clean hits ──────────────────────────────────────────────────────────────
  groundSpeedMin: 15,
  groundSpeedMax: 34,
  groundAngleMax: 7.9,
  loftSpeedMin: 22,
  loftSpeedMax: 40,
  loftAngleMin: 18,
  loftAngleMax: 42,
  defendSpeedMin: 2,
  defendSpeedMax: 8,
  defendAngleMin: 2,
  defendAngleMax: 8,
  /** Speed factor f = base + power*P + timing*tq + noise, scaled by (suitSpeedFloor + rest*suit). */
  speedBase: 0.12,
  speedPower: 0.45,
  speedTiming: 0.25,
  speedNoise: 0.06,
  suitSpeedFloor: 0.7,
  /** Direction: degrees of rotation per unit of timing error (units of the good window), and noise. */
  earlyDragDeg: 16,
  lateFineDeg: 14,
  lateOffDeg: 10,
  dirNoiseDeg: 4,
  /** Degrees of direction shift per metre the ball is off the shot's ideal line. */
  lineDirDeg: 12,
  launchNoiseGround: 2.5,
  launchNoiseLoft: 5,
  /** Early lofts go up steeper by this many degrees per timing unit. */
  earlyLoftDeg: 5,

  // ── Edges ───────────────────────────────────────────────────────────────────
  /** Fraction of the incoming speed an edge keeps, range. */
  edgeKeepMin: 0.3,
  edgeKeepMax: 0.6,
  edgeUpMin: 1.5,
  edgeUpMax: 5.5,
  /** Top edges go up steeply. */
  topAngleMin: 50,
  topAngleMax: 78,
  topSpeedMin: 9,
  topSpeedMax: 22,
  /** An inside edge on the stump line may run on to the stumps; chance when the ball is that straight. */
  insideOnStumps: 0.3,
  insideOnPad: 0.22,
  /** A bottom edge into the ground may roll on to the stumps (played on). */
  bottomOnStumps: 0.3,

  // ── Misses and what follows ─────────────────────────────────────────────────
  /** After the pad / body the ball keeps this share of its speed. */
  padKeep: 0.28,
  bodyKeep: 0.18,
  /** Slower than this after a pad / body hit and the ball is simply dead. */
  deflectDeadSpeed: 3.0,
  /** Ball handed to the field this far (m) from the striker once it is in play. */
  handOverDistance: 2.5,
  /** Stumped: base chance per eligible miss, times foot-out weight; very early doubles it. */
  stumpedBase: 0.16,
  stumpedEarlyBoost: 1.0,
  /** Hit wicket on a missed back-foot pull or hook. */
  hitWicketChance: 0.012,

  // ── Keeper ──────────────────────────────────────────────────────────────────
  keeperBackY: 25,
  keeperUpY: 10.8,
  /** Highest and lowest the keeper can take a ball, and how far sideways he can reach (m). */
  keeperReachHigh: 2.15,
  keeperReachLow: 0.04,
  keeperReachSide: 1.9,
  /** Fumble chance = base - keepingGain*keeping/99, scaled up by difficulty (side and height). */
  fumbleBase: 0.035,
  fumbleKeepingGain: 0.028,
  /** Keeper's lateral speed (m/s) and when he starts moving (ticks). */
  keeperSpeed: 4.0,
  keeperTakeLeadTicks: 10,

  // ── Misc ────────────────────────────────────────────────────────────────────
  /** Hard limit on a delivery's length (ticks), a safety net. */
  maxTicks: 1400,
} as const;

export type TuningKey = keyof typeof TUNING;

/** Release height by style (m). */
export const RELEASE_HEIGHT: Record<BowlingStyle, number> = {
  fast: 2.28, fastMedium: 2.2, medium: 2.1,
  offSpin: 1.95, legSpin: 1.92, leftArmOrthodox: 1.98, leftArmWrist: 1.9,
};

/** Swing weather lookup. */
export const WEATHER_SWING: Record<Weather, number> = {
  sunny: TUNING.swingSunny, overcast: TUNING.swingOvercast, humid: TUNING.swingHumid,
};

export interface VariationTuning {
  /** Speed multiplier on the stock speed. */
  speed: number;
  /** Which way air swing goes relative to the striker; 'none' for everything that doesn't swing. */
  swing: 'off' | 'leg' | 'none';
  /** Multiplier on the swing deviation. */
  swingGain: number;
  /** Random sideways drift in the air as a fraction of swingDispFull (standard deviation). */
  drift: number;
  /** Extra downward acceleration late in flight (m/s^2): the dip of a flighted or top-spun ball. */
  dip: number;
  /** Multiplier on spin turn at the bounce. */
  turn: number;
  /** Added to the bounce restitution (top-spin bounces more, a slider skids low). */
  bounceAdd: number;
  /** Multiplier on horizontal speed kept through the bounce. */
  skid: number;
  /** Meter sweet-zone width multiplier. */
  sweet: number;
  /** Multiplier on aim scatter. */
  scatter: number;
}

const V = (o: Partial<VariationTuning>): VariationTuning => ({
  speed: 1, swing: 'none', swingGain: 0, drift: 0, dip: 0, turn: 0, bounceAdd: 0, skid: 1, sweet: 1, scatter: 1, ...o,
});

export const VARIATION_TUNING: Record<Variation, VariationTuning> = {
  stock: V({ drift: 0.22, turn: 1.0 }),
  outswing: V({ swing: 'off', swingGain: 1.0, drift: 0.05, sweet: 0.95 }),
  inswing: V({ swing: 'leg', swingGain: 1.0, drift: 0.05, sweet: 0.95 }),
  offCutter: V({ speed: 0.94, drift: 0.05, sweet: 0.92, scatter: 1.1 }),
  legCutter: V({ speed: 0.94, drift: 0.05, sweet: 0.92, scatter: 1.1 }),
  slower: V({ speed: 0.8, drift: 0.1, dip: 3, sweet: 0.88, scatter: 1.2, bounceAdd: -0.02 }),
  effort: V({ speed: 1.04, drift: 0.1, sweet: 0.7, scatter: 1.35 }),
  armBall: V({ speed: 1.05, drift: 0.28, dip: 2, turn: 0, sweet: 0.95, skid: 1.04 }),
  topSpinner: V({ drift: 0.1, dip: 18, turn: 0.25, bounceAdd: 0.08, sweet: 0.95 }),
  flighted: V({ speed: 0.9, drift: 0.12, dip: 30, turn: 1.3, sweet: 0.95, scatter: 1.1 }),
  quicker: V({ speed: 1.1, drift: 0.1, dip: 0, turn: 0.55, skid: 1.03, sweet: 0.95 }),
  googly: V({ speed: 0.97, drift: 0.1, dip: 5, turn: 0.95, sweet: 0.9, scatter: 1.15 }),
  slider: V({ speed: 1.03, drift: 0.28, dip: 0, turn: 0, bounceAdd: -0.07, skid: 1.1, sweet: 0.95 }),
};

/** Stock dip of a spinner's ordinary ball (pace stock has none). */
export const SPIN_STOCK_DIP = 4;

export interface PitchTuning {
  /** Vertical restitution of the ball off this pitch. */
  restitution: number;
  /** Random restitution noise (std dev); the cracked pitch is the lottery. */
  restitutionSd: number;
  /** Fraction of horizontal speed kept through the bounce. */
  skid: number;
  /** Seam kick at the bounce, std dev in m/s of sideways speed, before ball-age and movement scaling. */
  seamSd: number;
  /** How much the surface grips and turns a spinner, 0..1. */
  dryness: number;
  /** Baseline random sideways kick at the bounce from the surface itself (m/s std dev). */
  kickSd: number;
  /** Cutters bite more on a dry surface. */
  cutterGain: number;
  /** Wear reduces restitution extra on these (dust bowls keep low). */
  wearBounceLoss: number;
}

export const PITCH_TUNING: Record<PitchType, PitchTuning> = {
  green: { restitution: 0.64, restitutionSd: 0.015, skid: 0.8, seamSd: 1.7, dryness: 0.3, kickSd: 0.25, cutterGain: 1.0, wearBounceLoss: 1.0 },
  flat: { restitution: 0.6, restitutionSd: 0.012, skid: 0.78, seamSd: 0.5, dryness: 0.45, kickSd: 0.1, cutterGain: 0.9, wearBounceLoss: 1.0 },
  dusty: { restitution: 0.5, restitutionSd: 0.03, skid: 0.7, seamSd: 0.4, dryness: 1.0, kickSd: 0.15, cutterGain: 1.2, wearBounceLoss: 1.6 },
  cracked: { restitution: 0.55, restitutionSd: 0.1, skid: 0.73, seamSd: 1.0, dryness: 0.85, kickSd: 0.9, cutterGain: 1.0, wearBounceLoss: 1.6 },
};

// ─── Shots ────────────────────────────────────────────────────────────────────

export type SideKind = 'off' | 'leg' | 'straight';

export interface ShotProfile {
  /** Foot the shot is naturally played off; null lets the length decide (front). */
  foot: 'front' | 'back' | null;
  /** Where the shot sends the ball, degrees from straight (down the ground), positive towards leg. */
  phi: number;
  /** Which side the shot is on; decides which way edges go. */
  side: SideKind;
  /** Ball line (metres outside off stump, negative = leg side) the shot wants: a range. */
  lineLo: number;
  lineHi: number;
  /** Metres outside that range over which suitability falls to zero. */
  lineSoft: number;
  /** Suitability by length bucket: short, good, full, full toss. */
  len: [number, number, number, number];
  /** Preferred ball height range at contact (m), and the metres outside it over which fit falls to zero. */
  zLo: number;
  zHi: number;
  zSoft: number;
  /** Speed scale on top of the ground/loft speed range. */
  power: number;
  /** Nominal launch angle (degrees) for the lofted version, and for the ground version. */
  loftAngle: number;
  groundAngle: number;
  /** A cross-bat shot: risks the ball being missed on the straight, and top edges. */
  cross: boolean;
  /** How far the foot leaves the crease: weight for stumping chances. */
  footOut: number;
}

const P = (o: ShotProfile): ShotProfile => o;

export const SHOT_PROFILE: Record<ShotId, ShotProfile> = {
  leave: P({ foot: null, phi: 0, side: 'straight', lineLo: 0, lineHi: 0, lineSoft: 1, len: [1, 1, 1, 1], zLo: 0, zHi: 3, zSoft: 1, power: 0, loftAngle: 0, groundAngle: 0, cross: false, footOut: 0 }),
  blockFront: P({ foot: 'front', phi: 0, side: 'straight', lineLo: -0.35, lineHi: 0.45, lineSoft: 0.55, len: [0.4, 0.9, 1.0, 0.9], zLo: 0, zHi: 1.0, zSoft: 0.5, power: 0.2, loftAngle: 10, groundAngle: 4, cross: false, footOut: 0.1 }),
  blockBack: P({ foot: 'back', phi: 0, side: 'straight', lineLo: -0.35, lineHi: 0.45, lineSoft: 0.55, len: [1.0, 0.95, 0.6, 0.3], zLo: 0.1, zHi: 1.6, zSoft: 0.5, power: 0.2, loftAngle: 10, groundAngle: 4, cross: false, footOut: 0 }),
  straightDrive: P({ foot: 'front', phi: 0, side: 'straight', lineLo: -0.1, lineHi: 0.28, lineSoft: 0.35, len: [0.05, 0.55, 1.0, 0.9], zLo: 0.03, zHi: 0.85, zSoft: 0.45, power: 1.0, loftAngle: 30, groundAngle: 3, cross: false, footOut: 1 }),
  coverDrive: P({ foot: 'front', phi: -38, side: 'off', lineLo: 0.1, lineHi: 0.62, lineSoft: 0.35, len: [0.05, 0.5, 1.0, 0.9], zLo: 0.03, zHi: 0.85, zSoft: 0.45, power: 1.0, loftAngle: 28, groundAngle: 3, cross: false, footOut: 1 }),
  onDrive: P({ foot: 'front', phi: 32, side: 'leg', lineLo: -0.45, lineHi: 0.05, lineSoft: 0.35, len: [0.05, 0.5, 1.0, 0.9], zLo: 0.03, zHi: 0.85, zSoft: 0.45, power: 1.0, loftAngle: 30, groundAngle: 3, cross: false, footOut: 1 }),
  squareDrive: P({ foot: 'front', phi: -78, side: 'off', lineLo: 0.35, lineHi: 0.95, lineSoft: 0.35, len: [0.1, 0.55, 0.95, 0.8], zLo: 0.03, zHi: 0.9, zSoft: 0.45, power: 0.95, loftAngle: 26, groundAngle: 3, cross: false, footOut: 0.7 }),
  backFootPunch: P({ foot: 'back', phi: -10, side: 'straight', lineLo: -0.1, lineHi: 0.45, lineSoft: 0.35, len: [0.95, 0.9, 0.35, 0.1], zLo: 0.35, zHi: 1.35, zSoft: 0.5, power: 0.85, loftAngle: 26, groundAngle: 5, cross: false, footOut: 0 }),
  backFootDrive: P({ foot: 'back', phi: -32, side: 'off', lineLo: 0.15, lineHi: 0.7, lineSoft: 0.35, len: [0.9, 0.85, 0.3, 0.1], zLo: 0.35, zHi: 1.35, zSoft: 0.5, power: 0.9, loftAngle: 26, groundAngle: 5, cross: false, footOut: 0 }),
  squareCut: P({ foot: 'back', phi: -88, side: 'off', lineLo: 0.3, lineHi: 1.0, lineSoft: 0.35, len: [1.0, 0.7, 0.2, 0.05], zLo: 0.4, zHi: 1.3, zSoft: 0.45, power: 0.9, loftAngle: 24, groundAngle: 5, cross: true, footOut: 0 }),
  lateCut: P({ foot: 'back', phi: -128, side: 'off', lineLo: 0.2, lineHi: 0.85, lineSoft: 0.35, len: [0.95, 0.75, 0.25, 0.05], zLo: 0.3, zHi: 1.2, zSoft: 0.45, power: 0.65, loftAngle: 28, groundAngle: 4, cross: false, footOut: 0 }),
  upperCut: P({ foot: 'back', phi: -135, side: 'off', lineLo: 0.35, lineHi: 1.0, lineSoft: 0.3, len: [0.95, 0.5, 0.1, 0.05], zLo: 0.9, zHi: 1.9, zSoft: 0.4, power: 0.8, loftAngle: 32, groundAngle: 6, cross: true, footOut: 0 }),
  dab: P({ foot: 'front', phi: -150, side: 'off', lineLo: 0.1, lineHi: 0.7, lineSoft: 0.35, len: [0.5, 0.9, 0.7, 0.3], zLo: 0.03, zHi: 0.9, zSoft: 0.45, power: 0.4, loftAngle: 24, groundAngle: 3, cross: false, footOut: 0 }),
  pull: P({ foot: 'back', phi: 98, side: 'leg', lineLo: -0.55, lineHi: 0.15, lineSoft: 0.35, len: [1.0, 0.6, 0.15, 0.4], zLo: 0.5, zHi: 1.6, zSoft: 0.45, power: 0.95, loftAngle: 30, groundAngle: 6, cross: true, footOut: 0 }),
  hook: P({ foot: 'back', phi: 148, side: 'leg', lineLo: -0.6, lineHi: 0.15, lineSoft: 0.35, len: [0.95, 0.4, 0.05, 0.05], zLo: 1.05, zHi: 2.0, zSoft: 0.4, power: 0.9, loftAngle: 34, groundAngle: 6, cross: true, footOut: 0 }),
  flick: P({ foot: 'front', phi: 68, side: 'leg', lineLo: -0.7, lineHi: -0.02, lineSoft: 0.35, len: [0.2, 0.8, 1.0, 0.9], zLo: 0.03, zHi: 0.95, zSoft: 0.45, power: 0.85, loftAngle: 28, groundAngle: 4, cross: true, footOut: 0.5 }),
  glance: P({ foot: null, phi: 142, side: 'leg', lineLo: -0.8, lineHi: 0.0, lineSoft: 0.35, len: [0.4, 0.9, 0.9, 0.7], zLo: 0.03, zHi: 1.2, zSoft: 0.45, power: 0.55, loftAngle: 26, groundAngle: 4, cross: false, footOut: 0.2 }),
  sweep: P({ foot: 'front', phi: 112, side: 'leg', lineLo: -0.3, lineHi: 0.35, lineSoft: 0.3, len: [0.1, 0.55, 1.0, 0.85], zLo: 0.03, zHi: 0.8, zSoft: 0.35, power: 0.8, loftAngle: 30, groundAngle: 4, cross: true, footOut: 0.4 }),
  reverseSweep: P({ foot: 'front', phi: -128, side: 'off', lineLo: -0.1, lineHi: 0.5, lineSoft: 0.3, len: [0.1, 0.5, 1.0, 0.8], zLo: 0.03, zHi: 0.8, zSoft: 0.35, power: 0.75, loftAngle: 30, groundAngle: 4, cross: true, footOut: 0.3 }),
  slogSweep: P({ foot: 'front', phi: 78, side: 'leg', lineLo: -0.6, lineHi: 0.2, lineSoft: 0.4, len: [0.2, 0.6, 0.9, 0.8], zLo: 0.03, zHi: 0.9, zSoft: 0.4, power: 0.95, loftAngle: 36, groundAngle: 5, cross: true, footOut: 0.5 }),
  loftedStraight: P({ foot: 'front', phi: 4, side: 'straight', lineLo: -0.1, lineHi: 0.3, lineSoft: 0.35, len: [0.2, 0.55, 1.0, 0.9], zLo: 0.03, zHi: 1.0, zSoft: 0.45, power: 1.0, loftAngle: 31, groundAngle: 4, cross: false, footOut: 1 }),
  loftedCover: P({ foot: 'front', phi: -36, side: 'off', lineLo: 0.1, lineHi: 0.7, lineSoft: 0.35, len: [0.3, 0.5, 0.95, 0.9], zLo: 0.03, zHi: 1.0, zSoft: 0.45, power: 0.97, loftAngle: 29, groundAngle: 4, cross: false, footOut: 1 }),
  loftedOn: P({ foot: 'front', phi: 30, side: 'leg', lineLo: -0.5, lineHi: 0.1, lineSoft: 0.35, len: [0.2, 0.5, 0.95, 0.9], zLo: 0.03, zHi: 1.0, zSoft: 0.45, power: 0.97, loftAngle: 31, groundAngle: 4, cross: false, footOut: 1 }),
  slog: P({ foot: 'front', phi: 62, side: 'leg', lineLo: -0.6, lineHi: 0.4, lineSoft: 0.5, len: [0.55, 0.45, 0.75, 0.8], zLo: 0.03, zHi: 1.4, zSoft: 0.6, power: 1.0, loftAngle: 38, groundAngle: 6, cross: true, footOut: 0.8 }),
  ramp: P({ foot: 'back', phi: -162, side: 'off', lineLo: -0.2, lineHi: 0.4, lineSoft: 0.3, len: [0.5, 0.5, 0.5, 0.2], zLo: 0.3, zHi: 1.2, zSoft: 0.4, power: 0.7, loftAngle: 40, groundAngle: 6, cross: true, footOut: 0 }),
};
