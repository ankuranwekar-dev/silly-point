/**
 * Silly Point rules engine: the laws of cricket as pure functions over MatchState.
 * Match state changes ONLY through these functions; none of them mutates its input.
 */
export { RulesError } from './errors';
export {
  createMatch, applyToss, eligibleBowlers, setBowler, setNextBatter, newBallAvailable, takeNewBall,
} from './match';
export { applyBall } from './apply-ball';
export { startNextInnings, canEnforceFollowOn, enforceFollowOn, declare } from './flow';
export {
  endOfSessionPending, advanceClock, timeIsUp, matchBallsRemaining, sessionEndBalls, dayBalls,
} from './test-clock';
export { currentInnings, oversText, teamTotal } from './innings';
export {
  runRate, requiredRate, runsNeeded, ballsRemaining, isFreeHit, fieldingRestriction, situationText,
  NO_RESTRICTION,
} from './derived';
export { scorecard } from './scorecard';
export type { Scorecard, ScorecardBatterRow, ScorecardBowlerRow } from './scorecard';
export { dismissalText } from './dismissals';
export { playerOfMatch } from './results';
export { TEAM_NAMES, teamName, resolveName } from './names';
export type { NameLookup } from './names';
