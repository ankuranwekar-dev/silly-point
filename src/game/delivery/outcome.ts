/**
 * Reads a finished delivery (plus the loose ball's flight, until the field view exists) and says
 * what it means for the scoreboard, the caption, the umpire and the commentary. Pure: the same
 * inputs and seed always give the same report, which is what makes a Nets ball replayable.
 */
import { createRng, hashSeed } from '../../core';
import type {
  BallSetup, CommentaryKey, CrowdCue, DeliveryResult, DismissalKind, EdgeKind, ShotId, ShotInput, TimingGrade, UmpireAnim,
} from '../../core';
import { TUNING } from '../../sim/physics';
import type { FlightTrace } from './ballflight';
import { ticksToRealMs } from './timing';

export const SHOT_LABEL: Record<ShotId, string> = {
  leave: 'Leave', blockFront: 'Forward defence', blockBack: 'Back-foot defence',
  straightDrive: 'Straight drive', coverDrive: 'Cover drive', onDrive: 'On drive', squareDrive: 'Square drive',
  backFootPunch: 'Back-foot punch', backFootDrive: 'Back-foot drive',
  squareCut: 'Square cut', lateCut: 'Late cut', upperCut: 'Upper cut', dab: 'Dab',
  pull: 'Pull', hook: 'Hook', flick: 'Flick', glance: 'Glance',
  sweep: 'Sweep', reverseSweep: 'Reverse sweep', slogSweep: 'Slog sweep',
  loftedStraight: 'Lofted straight hit', loftedCover: 'Lofted cover drive', loftedOn: 'Lofted on drive', slog: 'Slog', ramp: 'Ramp shot',
};

export const GRADE_LABEL: Record<TimingGrade, string> = {
  perfect: 'PERFECT', good: 'GOOD', early: 'EARLY', late: 'LATE', veryEarly: 'WAY TOO EARLY', veryLate: 'WAY TOO LATE',
};

/** The tally's histogram rows. */
export type GradeBucket = TimingGrade | 'noShot';
export const GRADE_BUCKETS: readonly GradeBucket[] = ['perfect', 'good', 'early', 'late', 'veryEarly', 'veryLate', 'noShot'];

export type WicketText = DismissalKind | 'caught' | 'caughtBehind';

export interface BallReport {
  shot: ShotId | null;
  grade: TimingGrade | null;
  /** Real ms between the press and the ideal moment. Negative = early. Null if no shot. Approximate: see PLAN notes. */
  timingMs: number | null;
  contact: DeliveryResult['contact'];
  edge: EdgeKind | null;
  batRuns: number;
  byes: number;
  legByes: number;
  /** Wide or no-ball penalty run. */
  penalty: number;
  /** Everything added to the score. */
  totalRuns: number;
  /** Counts as a ball faced / bowled. */
  legal: boolean;
  extra: DeliveryResult['extra'];
  boundary: 0 | 4 | 6;
  wicket: WicketText | null;
  speedKph: number;
  headline: string;
  detail: string;
  /** One line for the "last ball" caption. */
  caption: string;
  signal: UmpireAnim | null;
  commentary: CommentaryKey;
  crowd: CrowdCue | null;
  /** Use the full-screen result card (a hit that went into the field) rather than the in-view caption. */
  hitIntoField: boolean;
  bucket: GradeBucket;
}

export interface ReportInput {
  result: DeliveryResult;
  press: ShotInput | null;
  arrivalTick: number;
  setup: BallSetup;
  gameSpeed: number;
  /** The flown-out ball, when the delivery ended with the ball in play. */
  trace: FlightTrace | null;
  ballSeed?: number;
}

const WICKET_DETAIL: Record<WicketText, string> = {
  bowled: 'Bowled', lbw: 'LBW', stumped: 'Stumped', hitWicket: 'Hit wicket', runOut: 'Run out', caught: 'Caught', caughtBehind: 'Caught behind',
};

const WICKET_COMMENTARY: Record<WicketText, CommentaryKey> = {
  bowled: 'wicketBowled', lbw: 'wicketLbw', stumped: 'wicketStumped', hitWicket: 'wicketHitWicket',
  runOut: 'wicketRunOut', caught: 'wicketCaught', caughtBehind: 'wicketCaughtBehind',
};

const CRICKET_DIST_ORIGIN_Y = 9;

/** Runs for a ball that rolls to rest, from how far it went (the fielders are not simulated yet). */
export function runsForDistance(distM: number): number {
  if (distM < 9) return 0;
  if (distM < 24) return 1;
  if (distM < 40) return 2;
  return 3;
}

function peakHeightBeforeBounce(trace: FlightTrace): number {
  let peak = 0;
  const end = trace.firstBounce ? trace.firstBounce.index : trace.samples.length;
  for (let i = 0; i < end; i++) peak = Math.max(peak, trace.samples[i]!.pos.z);
  return peak;
}

interface FieldRead {
  boundary: 0 | 4 | 6;
  runs: number;
  caught: 'caught' | 'caughtBehind' | null;
}

/** Stand-in for the field sim: boundary, runs and catches from the loose ball's flight alone. */
function readField(input: ReportInput, rng: ReturnType<typeof createRng>): FieldRead {
  const { result, trace } = input;
  const none: FieldRead = { boundary: 0, runs: 0, caught: null };
  if (!trace || result.state !== 'inPlay') return none;
  const landing = trace.firstBounce ?? { x: trace.rest.x, y: trace.rest.y, index: trace.samples.length - 1 };
  const roll = rng.next();
  const behind = landing.y > 11;

  if (trace.boundaryAt >= 0) {
    return { boundary: trace.bouncesAtBoundary === 0 ? 6 : 4, runs: 0, caught: null };
  }
  const peak = peakHeightBeforeBounce(trace);
  const airborne = peak >= 0.9;
  const dist = Math.hypot(landing.x, landing.y - CRICKET_DIST_ORIGIN_Y);
  if (result.contact === 'bat' && airborne) {
    if (result.edge !== null && behind) {
      const p = result.edge === 'thin' ? 0.8 : 0.55;
      if (roll < p) return { boundary: 0, runs: 0, caught: 'caughtBehind' };
    } else {
      const p = result.edge === 'top' ? 0.8 : dist < 12 ? 0.5 : dist < 32 ? 0.46 : 0.34;
      if (dist > 4 && roll < p) return { boundary: 0, runs: 0, caught: 'caught' };
    }
  }
  const restDist = Math.hypot(trace.rest.x, trace.rest.y - CRICKET_DIST_ORIGIN_Y);
  return { boundary: 0, runs: runsForDistance(restDist), caught: null };
}

function bucketOf(grade: TimingGrade | null): GradeBucket {
  return grade ?? 'noShot';
}

function runsText(n: number): string {
  return n === 1 ? '1 RUN' : `${n} RUNS`;
}

export function buildReport(input: ReportInput): BallReport {
  const { result, press, setup } = input;
  const rng = createRng(hashSeed(input.ballSeed ?? setup.seed, 'field'));
  const extra = result.extra;
  const legal = extra === 'none';
  const shot = result.shot;
  const shotLabel = shot ? SHOT_LABEL[shot] : null;
  const grade = result.timing;
  const ev = result.events;
  const beaten = ev.some((e) => e.kind === 'beaten');

  // Early press means a negative error: the swing was committed before the ball arrived.
  const timingMs = press && shot
    ? ticksToRealMs(press.tick + TUNING.swingTicks - input.arrivalTick, input.gameSpeed)
    : null;

  const field = readField(input, rng);

  // A bowled or LBW does not count off a no-ball or a free hit.
  const canDismiss = extra !== 'noBall' && !setup.freeHit;
  let wicket: WicketText | null = null;
  if (result.wicket && canDismiss) wicket = result.wicket.kind;
  else if (field.caught && canDismiss) wicket = field.caught;

  const out: WicketText | null = wicket;
  const dismissed = out !== null;
  // On a wide, anything the keeper lets through is added to the wide itself.
  const boundary = dismissed || extra === 'wide' ? 0 : field.boundary;
  let batRuns = 0;
  let byes = 0;
  let legByes = 0;
  let widePlus = 0;
  if (!dismissed) {
    const base = field.boundary !== 0 ? field.boundary : field.runs;
    if (extra === 'wide') widePlus = result.contact === 'none' ? base : 0;
    else if (result.contact === 'bat') batRuns = base;
    else if (result.contact === 'none') byes = base;
    else legByes = base;
  }
  const penalty = extra === 'none' ? 0 : 1 + widePlus;
  const totalRuns = batRuns + byes + legByes + penalty;

  // Umpire signal, commentary and crowd.
  let signal: UmpireAnim | null = null;
  let commentary: CommentaryKey = 'dot';
  let crowd: CrowdCue | null = null;
  if (out !== null) {
    signal = 'out';
    commentary = WICKET_COMMENTARY[out];
    crowd = 'wicket';
  } else if (extra === 'wide') {
    signal = 'wide'; commentary = 'wide'; crowd = 'groan';
  } else if (extra === 'noBall') {
    signal = 'noBall'; commentary = 'noBall'; crowd = 'gasp';
  } else if (boundary === 6) {
    signal = 'six'; commentary = 'six'; crowd = 'six';
  } else if (boundary === 4) {
    signal = 'four'; commentary = 'four'; crowd = 'boundary';
  } else if (byes > 0) {
    signal = 'bye'; commentary = 'byes'; crowd = null;
  } else if (legByes > 0) {
    signal = 'legBye'; commentary = 'legByes';
  } else if (batRuns >= 2) {
    commentary = 'twoOrThree'; crowd = 'applause';
  } else if (batRuns === 1) {
    commentary = 'single';
  } else if (result.edge !== null) {
    commentary = 'edgeSafe'; crowd = 'gasp';
  } else if (shot === null) {
    commentary = ev.some((e) => e.kind === 'pitched') ? 'left' : 'dot';
  } else if (beaten) {
    commentary = 'beaten'; crowd = 'groan';
  } else if (shot === 'blockFront' || shot === 'blockBack') {
    commentary = 'defended';
  }

  // Cards and captions.
  let headline: string;
  let detail: string;
  if (out !== null) { headline = 'OUT!'; detail = WICKET_DETAIL[out]; }
  else if (extra === 'wide') { headline = 'WIDE'; detail = penalty > 1 ? `+${penalty} extras` : '+1 extra'; }
  else if (extra === 'noBall') { headline = 'NO BALL'; detail = totalRuns > 1 ? `+${totalRuns} total` : '+1 extra'; }
  else if (boundary === 6) { headline = 'SIX!'; detail = shotLabel ?? ''; }
  else if (boundary === 4) { headline = 'FOUR!'; detail = shotLabel ?? ''; }
  else if (totalRuns > 0) { headline = runsText(totalRuns); detail = byes ? 'Byes' : legByes ? 'Leg byes' : shotLabel ?? ''; }
  else { headline = 'DOT BALL'; detail = shotLabel && shot !== 'leave' ? shotLabel : ''; }

  const gradeWord = grade ? GRADE_LABEL[grade] : null;
  let caption: string;
  if (extra === 'wide') caption = 'Wide ball';
  else if (out === 'caught' || out === 'caughtBehind') {
    caption = result.edge ? `Edged - ${WICKET_DETAIL[out].toLowerCase()}` : `${shotLabel ?? 'Shot'} - ${WICKET_DETAIL[out].toLowerCase()}`;
  } else if (out !== null) caption = shotLabel && shot !== 'leave' ? `${shotLabel} - missed - ${WICKET_DETAIL[out]}` : `Left - ${WICKET_DETAIL[out]}`;
  else if (result.edge) caption = `Edged - ${boundary ? (boundary === 6 ? 'six' : 'four') : totalRuns > 0 ? runsText(totalRuns).toLowerCase() : 'no run'}`;
  else if (shot === null) caption = 'Left alone';
  else if (result.contact === 'bat') caption = `${shotLabel} - ${gradeWord}${boundary ? ` - ${boundary === 6 ? 'SIX' : 'FOUR'}` : totalRuns > 0 ? ` - ${runsText(totalRuns)}` : ''}`;
  else if (result.contact === 'pad') caption = `${shotLabel} - hit on the pad`;
  else if (beaten) caption = `${shotLabel} - missed`;
  else caption = shotLabel ?? '';
  if (extra === 'noBall') caption = `No ball! ${caption}`;

  const hitIntoField = (!dismissed && extra !== 'wide' && result.state === 'inPlay' && result.contact === 'bat') || out === 'caught';

  return {
    shot, grade, timingMs, contact: result.contact, edge: result.edge,
    batRuns, byes, legByes, penalty, totalRuns, legal, extra, boundary, wicket,
    speedKph: result.speedKph, headline, detail, caption, signal, commentary, crowd,
    hitIntoField, bucket: bucketOf(grade),
  };
}

/** "12 ms early" / "7 ms late" / "on the button" */
export function timingText(ms: number | null): string {
  if (ms === null) return '';
  const a = Math.abs(Math.round(ms));
  if (a < 4) return 'on the button';
  return `${a} ms ${ms < 0 ? 'early' : 'late'}`;
}
