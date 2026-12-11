import type { BallOutcome, BatterCard, DismissalKind } from '../../core';
import { resolveName } from './names';
import type { NameLookup } from './names';

/**
 * Whether an appeal that was upheld actually dismisses the batter.
 * - Run out is the only way out off a no-ball (Law 21) and on a free hit.
 * - A wide protects against bowled, caught and LBW (Law 22) but not stumped, run out or hit wicket.
 */
export function wicketStands(kind: DismissalKind, extra: BallOutcome['extra'], freeHit: boolean): boolean {
  if (kind === 'runOut') return true;
  if (freeHit || extra === 'noBall') return false;
  if (extra === 'wide') return kind === 'stumped' || kind === 'hitWicket';
  return true;
}

/** Run outs are not the bowler's wicket. */
export function creditedToBowler(kind: DismissalKind): boolean {
  return kind !== 'runOut';
}

/** "c Smith b Jones", "lbw b Jones", "run out (Smith)", "st †Keeper b Spinner", "not out". */
export function dismissalText(card: BatterCard, names?: NameLookup): string {
  switch (card.status) {
    case 'yetToBat': return 'did not bat';
    case 'batting':
    case 'notOut': return 'not out';
    case 'out': break;
  }
  const d = card.dismissal;
  if (d === null) return 'out';
  const bowler = d.bowlerId === null ? '' : resolveName(names, d.bowlerId);
  const fielder = d.fielderId === null ? '' : resolveName(names, d.fielderId);
  switch (d.kind) {
    case 'bowled': return `b ${bowler}`;
    case 'lbw': return `lbw b ${bowler}`;
    case 'hitWicket': return `hit wicket b ${bowler}`;
    case 'caught':
      if (d.fielderId === null) return `c b ${bowler}`;
      return d.fielderId === d.bowlerId ? `c & b ${bowler}` : `c ${fielder} b ${bowler}`;
    case 'stumped': return `st †${fielder} b ${bowler}`;
    case 'runOut': return fielder === '' ? 'run out' : `run out (${fielder})`;
  }
}
