import type { BallOutcome } from '../../core';

/** What one delivery adds to the scorebook, after the Laws have been applied. */
export interface DeliveryScore {
  legal: boolean;
  batRuns: number;
  wides: number;
  noBalls: number;
  byes: number;
  legByes: number;
  /** Everything added to the team total. */
  teamRuns: number;
  /** Runs charged to the bowler: bat runs, wides and no-balls, never byes or leg-byes. */
  bowlerRuns: number;
  /** Completed runs that decide whether the batters change ends. */
  endsRun: number;
  /** Does the striker face this ball? Not on a wide. */
  batterFaces: boolean;
  four: boolean;
  six: boolean;
}

/** Runs a boundary is worth when they do not come off the bat: never a six (Law 19.8). */
const NON_BAT_BOUNDARY = 4;
/** The boundary allowance on a wide: 4, plus the wide penalty (Law 22). */
const WIDE_BOUNDARY_ALLOWANCE = 4;

/**
 * Pure arithmetic of one delivery.
 *
 * `wicketStands` matters because a batter given out other than run out ends the
 * ball at once (Law 20, dead ball), so no running or boundary counts: only the wide or
 * no-ball penalty does. A run out leaves the runs completed before it intact (Law 38, run out).
 */
export function scoreDelivery(o: BallOutcome, wicketStands: boolean): DeliveryScore {
  const killsRuns = wicketStands && o.wicket !== null && o.wicket.kind !== 'runOut';
  const completed = killsRuns ? 0 : o.completedRuns;
  const boundary = killsRuns ? 0 : o.boundary;

  const score: DeliveryScore = {
    legal: o.extra === 'none',
    batRuns: 0, wides: 0, noBalls: 0, byes: 0, legByes: 0,
    teamRuns: 0, bowlerRuns: 0, endsRun: completed,
    batterFaces: o.extra !== 'wide',
    four: false, six: false,
  };

  if (o.extra === 'wide') {
    // Law 22: 1 penalty run plus every run run, all scored as wides; a boundary is 4 plus the penalty.
    score.wides = 1 + (boundary > 0 ? Math.max(completed, WIDE_BOUNDARY_ALLOWANCE) : completed);
  } else {
    if (o.extra === 'noBall') score.noBalls = 1; // Law 21: a 1-run penalty, off the bat or not.
    // Law 19.8: the boundary allowance replaces runs run, unless more runs were actually completed.
    const allowance = boundary === 0 ? 0 : o.runsType === 'bat' ? boundary : Math.min(boundary, NON_BAT_BOUNDARY);
    const runs = Math.max(allowance, completed);
    if (o.runsType === 'bat') {
      score.batRuns = runs;
      score.four = boundary === 4 && runs === 4;
      score.six = boundary === 6 && runs === 6;
    } else if (o.runsType === 'byes') {
      score.byes = runs;
    } else {
      score.legByes = runs;
    }
  }

  score.teamRuns = score.batRuns + score.wides + score.noBalls + score.byes + score.legByes;
  score.bowlerRuns = score.batRuns + score.wides + score.noBalls; // byes/leg-byes are not the bowler's
  return score;
}
