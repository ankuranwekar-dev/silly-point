/** A single "how good is this player" number, for team-strength checks and UI hints. */
import type { Player } from '../core';
import { XI_SIZE } from '../core';

export function overall(p: Player): number {
  const bat = (p.batting.vsPace + p.batting.vsSpin) / 2 * 0.85 + p.batting.power * 0.15;
  const bowl = p.bowling?.skill ?? 0;
  switch (p.role) {
    case 'batter': return bat;
    case 'keeper': return bat * 0.85 + p.fielding.keeping * 0.15;
    case 'allrounder': return (bat + bowl) / 2;
    case 'bowler': return bowl * 0.85 + bat * 0.15;
  }
}

/** Mean rating of the default XI (first 11 squad entries). */
export function xiStrength(squad: readonly Player[]): number {
  const xi = squad.slice(0, XI_SIZE);
  return xi.reduce((s, p) => s + overall(p), 0) / xi.length;
}
