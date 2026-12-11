import type { BallOutcome, InningsState, MatchState } from '../../core';
import { creditedToBowler, wicketStands } from './dismissals';
import { RulesError } from './errors';
import {
  allOutWickets, batterCard, bowlerCardOrNull, closeInnings, currentInnings, draftInnings,
  eligibleBowlersFor, withInnings,
} from './innings';
import { afterInningsClosed } from './flow';
import { scoreDelivery } from './scoring';
import type { DeliveryScore } from './scoring';
import { endOfSessionPending, timeIsUp } from './test-clock';
import { finishMatch, DRAW_RESULT } from './results';

function validate(inn: InningsState, o: BallOutcome): void {
  if (o.strikerId !== inn.strikerId || o.nonStrikerId !== inn.nonStrikerId) {
    throw new RulesError('outcome batters do not match the batters at the crease');
  }
  if (inn.currentBowlerId !== null && inn.currentBowlerId !== o.bowlerId) {
    throw new RulesError('outcome bowler is not the bowler of this over');
  }
  if (!Number.isInteger(o.completedRuns) || o.completedRuns < 0) {
    throw new RulesError('completedRuns must be a non-negative integer');
  }
  const w = o.wicket;
  if (w !== null) {
    if (w.playerOutId !== inn.strikerId && w.playerOutId !== inn.nonStrikerId) {
      throw new RulesError('the dismissed player is not at the crease');
    }
    // Only a run out can dismiss the non-striker.
    if (w.kind !== 'runOut' && w.playerOutId !== inn.strikerId) {
      throw new RulesError(`${w.kind} can only dismiss the striker`);
    }
  }
}

/** Runs charged to the bowler in a finished over, for maiden detection. Logged wickets always stood. */
function chargedInOver(inn: InningsState, over: number): number {
  let sum = 0;
  for (const rec of inn.log) {
    if (rec.over === over) sum += scoreDelivery(rec.outcome, rec.outcome.wicket !== null).bowlerRuns;
  }
  return sum;
}

/**
 * The next batter in, in batting order. null when the side is all out.
 * "In order" means the first card still marked yetToBat.
 */
function nextBatterId(inn: InningsState): string | null {
  return inn.batters.find((b) => b.status === 'yetToBat')?.playerId ?? null;
}

interface Placement { striker: string | null; nonStriker: string | null }

/**
 * Who stands where after a standing dismissal.
 *  - Run out (Law 38): the surviving batter keeps the end he was running to, so the
 *    new batter takes the end whose wicket was broken. `brokenAt` says which end that is
 *    ('battingEnd' = the striker's end at the moment of delivery, 'bowlingEnd' = the other).
 *    If it is unknown, the new batter takes the end the dismissed batter was at after the
 *    runs already completed.
 *  - Caught (Law 18.11, 2022): the new batter always takes strike, even if the batters crossed.
 *  - Everything else dismisses the striker, who is at the striker's end.
 */
function placeAfterWicket(
  o: BallOutcome, score: DeliveryScore, striker: string, nonStriker: string, newId: string | null,
): Placement {
  const w = o.wicket!;
  const survivor = w.playerOutId === striker ? nonStriker : striker;
  if (w.kind !== 'runOut') return { striker: newId, nonStriker: survivor };
  let newAtStrikersEnd: boolean;
  if (w.brokenAt === 'battingEnd') newAtStrikersEnd = true;
  else if (w.brokenAt === 'bowlingEnd') newAtStrikersEnd = false;
  else {
    const swapped = score.endsRun % 2 === 1;
    const strikerAtStrikersEnd = !swapped;
    newAtStrikersEnd = (w.playerOutId === striker) === strikerAtStrikersEnd;
  }
  return newAtStrikersEnd
    ? { striker: newId, nonStriker: survivor }
    : { striker: survivor, nonStriker: newId };
}

/**
 * Applies one delivery. Pure: the input state is never mutated.
 * If no bowler has been set for the over, `outcome.bowlerId` is set implicitly
 * (and must be eligible), so callers may skip setBowler.
 */
export function applyBall(state: MatchState, outcome: BallOutcome): MatchState {
  if (state.status !== 'inProgress') throw new RulesError(`cannot bowl while the match is ${state.status}`);
  const old = currentInnings(state);
  if (old === null || old.closed) throw new RulesError('no innings in progress');
  if (endOfSessionPending(state)) throw new RulesError('a session break is pending: call advanceClock first');
  validate(old, outcome);

  const inn = draftInnings(old);
  const rules = state.config.rules;

  if (inn.currentBowlerId === null) {
    if (!eligibleBowlersFor(state.config, inn).includes(outcome.bowlerId)) {
      throw new RulesError(`${outcome.bowlerId} may not bowl this over`);
    }
    inn.currentBowlerId = outcome.bowlerId;
  }
  if (bowlerCardOrNull(inn, outcome.bowlerId) === null) {
    inn.bowlers.push({ playerId: outcome.bowlerId, balls: 0, maidens: 0, runs: 0, wickets: 0, wides: 0, noBalls: 0 });
  }
  const bowler = bowlerCardOrNull(inn, outcome.bowlerId)!;
  const striker = inn.strikerId!;
  const nonStriker = inn.nonStrikerId!;
  const strikerCard = batterCard(inn, striker);

  const freeHitBall = inn.freeHit;
  const wicket = outcome.wicket;
  const stands = wicket !== null && wicketStands(wicket.kind, outcome.extra, freeHitBall);
  const score = scoreDelivery(outcome, stands);
  const ballsBefore = inn.balls;
  const over = Math.floor(ballsBefore / 6);

  // Runs and extras.
  inn.runs += score.teamRuns;
  inn.extras.wides += score.wides;
  inn.extras.noBalls += score.noBalls;
  inn.extras.byes += score.byes;
  inn.extras.legByes += score.legByes;
  if (score.batterFaces) strikerCard.balls += 1;
  strikerCard.runs += score.batRuns;
  if (score.four) strikerCard.fours += 1;
  if (score.six) strikerCard.sixes += 1;
  bowler.runs += score.bowlerRuns;
  if (outcome.extra === 'wide') bowler.wides += 1;
  if (outcome.extra === 'noBall') bowler.noBalls += 1;
  if (score.legal) { bowler.balls += 1; inn.balls += 1; }
  const partnership = inn.partnerships[inn.partnerships.length - 1]!;
  partnership.runs += score.teamRuns;
  if (score.legal) partnership.balls += 1;

  // Ends: odd completed runs swap the batters.
  let onStrike: string | null = striker;
  let atOtherEnd: string | null = nonStriker;
  if (score.endsRun % 2 === 1) { onStrike = nonStriker; atOtherEnd = striker; }

  if (stands && wicket !== null) {
    const out = batterCard(inn, wicket.playerOutId);
    out.status = 'out';
    out.dismissal = {
      kind: wicket.kind,
      bowlerId: creditedToBowler(wicket.kind) ? outcome.bowlerId : null,
      fielderId: wicket.fielderId,
    };
    if (creditedToBowler(wicket.kind)) bowler.wickets += 1;
    inn.wickets += 1;
    inn.fallOfWickets.push({ wicket: inn.wickets, runs: inn.runs, playerOutId: wicket.playerOutId, balls: inn.balls });
    const newId = inn.wickets >= allOutWickets(inn) ? null : nextBatterId(inn);
    if (newId !== null) {
      batterCard(inn, newId).status = 'batting';
      const survivor = wicket.playerOutId === striker ? nonStriker : striker;
      inn.partnerships.push({ wicket: inn.wickets + 1, batterA: survivor, batterB: newId, runs: 0, balls: 0 });
    }
    const placed = placeAfterWicket(outcome, score, striker, nonStriker, newId);
    onStrike = placed.striker;
    atOtherEnd = placed.nonStriker;
  }
  inn.strikerId = onStrike;
  inn.nonStrikerId = atOtherEnd;

  // Free hit: a no-ball earns one; wides and further no-balls carry it; a legal ball uses it up.
  if (score.legal) inn.freeHit = false;
  else if (outcome.extra === 'noBall') inn.freeHit = rules.freeHit && state.config.format === 'oneDay';

  inn.log.push({
    over,
    ball: (ballsBefore % 6) + 1,
    legal: score.legal,
    // A dismissal that did not stand is not recorded as a wicket, so the log alone replays the scorebook.
    outcome: stands ? outcome : { ...outcome, wicket: null },
    runs: score.teamRuns,
  });

  // Innings end conditions: target before all out before overs (a winning run beats everything).
  const overCompleted = score.legal && inn.balls % 6 === 0;
  if (overCompleted) {
    // A maiden is a completed over with no runs charged to the bowler (byes and leg-byes allowed).
    if (chargedInOver(inn, over) === 0) bowler.maidens += 1;
    inn.lastOverBowlerId = outcome.bowlerId;
    inn.currentBowlerId = null;
    inn.ballAgeOvers += 1;
  }
  let reason: InningsState['closeReason'] = null;
  if (inn.target !== null && inn.runs >= inn.target) reason = 'target';
  else if (inn.wickets >= allOutWickets(inn)) reason = 'allOut';
  else if (state.config.overs !== null && inn.balls >= state.config.overs * 6) reason = 'overs';
  if (reason !== null) closeInnings(inn, reason);
  // Ends change at the end of the over, but a finished innings keeps its final positions.
  else if (overCompleted && inn.strikerId !== null && inn.nonStrikerId !== null) {
    [inn.strikerId, inn.nonStrikerId] = [inn.nonStrikerId, inn.strikerId];
  }

  let next: MatchState = withInnings(state, state.current, inn);
  next = {
    ...next,
    sequence: state.sequence + 1,
    clock: state.clock !== null && score.legal
      ? { ...state.clock, ballsToday: state.clock.ballsToday + 1 }
      : state.clock,
  };

  if (inn.closed) return afterInningsClosed(next);
  if (timeIsUp(next)) {
    // Stumps on the last day: nothing can follow, so the match is drawn.
    const closed = draftInnings(inn);
    closeInnings(closed, 'time');
    return finishMatch(withInnings(next, state.current, closed), DRAW_RESULT);
  }
  return next;
}
