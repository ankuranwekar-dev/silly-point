import type {
  BallConditions, DeliveryPlan, Difficulty, Format, Ground, Kit, Player, ShotInput, Variation, Vec2,
} from '../../core';
import type { BallReport } from './outcome';

/** Who is doing what in one ball. */
export type HumanSide = 'bat' | 'bowl';

/** What the bowling side set up (kept between balls so the next one starts where the last did). */
export interface BowlSetup {
  variation: Variation;
  side: 'over' | 'round';
  marker: Vec2;
}

export interface BallRequest {
  /** Per-ball seed, from `hashSeed(sessionSeed, ballNumber)`. */
  seed: number;
  human: HumanSide;
  bowler: Player;
  striker: Player;
  nonStriker: Player;
  keeper: Player;
  /** Two fielders for the slip cordon (drawn when the keeper stands back). */
  slips?: readonly Player[];
  /** Kit worn by the batting side and the fielding side. */
  batKit: Kit;
  fieldKit: Kit;
  ground: Ground;
  conditions: BallConditions;
  difficulty: Difficulty;
  /** 0.5..1: how much slower than real time the ball plays. */
  gameSpeed: number;
  format?: Format;
  freeHit?: boolean;
  bowlerFatigue?: number;
  /** When the human bowls: where the previous ball left the setup. */
  bowlSetup?: BowlSetup;
  /** Extra placeholders for commentary lines ({score}, {overs}, ...). */
  commentaryVars?: Readonly<Record<string, string | number>>;
}

/** Everything the caller needs after a ball: the facts, plus the inputs to replay it exactly. */
export interface BallDone {
  report: BallReport;
  plan: DeliveryPlan;
  seed: number;
  press: ShotInput | null;
  bowlSetup: BowlSetup;
  /** The commentary line shown, for the "recent lines" list. */
  commentary: string | null;
}
