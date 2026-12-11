/**
 * Picks the two kits for a match, swapping in an alternative one-day kit when
 * the colours would be hard to tell apart on a small screen.
 */
import type { Format, Kit } from '../core';
import { colourDistance } from './colour';
import { TUNING } from './tuning';
import type { TeamEntry } from './teams/kit';

/** How different two one-day kits look: shirt matters most, then trousers and the pattern colour. */
export function kitDistance(a: Kit, b: Kit): number {
  return 0.7 * colourDistance(a.shirt, b.shirt) + 0.15 * colourDistance(a.trousers, b.trousers)
    + 0.15 * colourDistance(a.shirtAlt, b.shirtAlt);
}

function readable(a: Kit, b: Kit): boolean {
  return kitDistance(a, b) >= TUNING.kitClashDistance && colourDistance(a.shirt, b.shirt) >= TUNING.kitShirtMin;
}

/** Whites are shared in Tests, so only the team colours on cap, helmet and trim tell the sides apart. */
export function whitesDistance(a: Kit, b: Kit): number {
  return 0.5 * colourDistance(a.cap, b.cap) + 0.2 * colourDistance(a.helmet, b.helmet) + 0.3 * colourDistance(a.trim, b.trim);
}

export interface MatchKits {
  home: Kit;
  away: Kit;
  /** Which side wore its alternative kit, if any. */
  swapped: 'home' | 'away' | 'both' | null;
}

/**
 * Kits for a fixture. One-dayers use coloured kits and fall back to the stated
 * `altOneDay` of the away side, then the home side, then both, taking the
 * first combination that reads clearly. Tests use whites, which never swap.
 */
export function kitsForMatch(home: TeamEntry, away: TeamEntry, format: Format = 'oneDay'): MatchKits {
  if (format === 'test') return { home: home.kits.test, away: away.kits.test, swapped: null };
  const options: Array<[Kit, Kit, MatchKits['swapped']]> = [
    [home.kits.oneDay, away.kits.oneDay, null],
    [home.kits.oneDay, away.altOneDay, 'away'],
    [home.altOneDay, away.kits.oneDay, 'home'],
    [home.altOneDay, away.altOneDay, 'both'],
  ];
  for (const [h, a, swapped] of options) {
    if (readable(h, a)) return { home: h, away: a, swapped };
  }
  // Nothing passes: take the clearest of the four so the match still gets sensible kits.
  let best = options[0]!;
  for (const o of options) if (kitDistance(o[0], o[1]) > kitDistance(best[0], best[1])) best = o;
  return { home: best[0], away: best[1], swapped: best[2] };
}
