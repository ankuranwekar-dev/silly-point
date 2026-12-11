/**
 * Turns compact squad rows into full Player records.
 *
 * Authoring 192 players field by field would bury the interesting choices (who
 * they are, what they bring) under boilerplate, so each row states only the
 * essentials and the rest is derived from a per-player seeded stream. The
 * stream is keyed on the player id, so edits to one row never shift another.
 */
import { SPIN_ARM, VARIATIONS_BY_STYLE, createRng, hashSeed } from '../../core';
import type {
  Appearance, BowlingRatings, BowlingStyle, FacialHair, Hand, HairColour, HairStyle, Player, Role, SkinTone, TeamId,
  Variation,
} from '../../core';
import { TUNING } from '../tuning';

export type RoleCode = 'b' | 'k' | 'a' | 'w';

/**
 * [name, role, bats, rating, bowl, look, short?]
 *  - rating: batting level. Specialists 60-82, keepers/all-rounders 45-70, tailenders 15-35.
 *  - bowl: '' for none, else style code + skill [+ 'L' for left-arm pace], e.g. 'F82L', 'OS64', 'LW58'.
 *    Style codes: F fast, FM fast-medium, M medium, OS off-spin, LS leg-spin, LO left-arm orthodox, LW left-arm wrist.
 *  - look: skin 0-5, hair, hair colour, facial hair, build, height, batting headwear (7 characters).
 *  - short: only when the automatic short name does not fit in 12 characters.
 */
export type Row = readonly [name: string, role: RoleCode, bats: Hand, rating: number, bowl: string, look: string, short?: string];

export interface SquadOpts {
  teamId: TeamId;
  /** Added to every real bowler's skill and, halved, to non-tail batting; tunes team strength. */
  lift: number;
  /** -1 = suits pace, +1 = suits spin; decides which bowling type batters handle best. */
  spinSkew: number;
  /** Team batting aggression 0-1. */
  aggression: number;
}

const ROLES: Record<RoleCode, Role> = { b: 'batter', k: 'keeper', a: 'allrounder', w: 'bowler' };
const STYLES: Record<string, BowlingStyle> = {
  F: 'fast', FM: 'fastMedium', M: 'medium', OS: 'offSpin', LS: 'legSpin', LO: 'leftArmOrthodox', LW: 'leftArmWrist',
};
const HAIR: Record<string, HairStyle> = {
  s: 'shaved', c: 'crop', t: 'short', u: 'curly', w: 'wavy', l: 'long', m: 'mullet', r: 'receding', b: 'bald',
};
const HAIR_COLOUR: Record<string, HairColour> = { k: 'black', d: 'darkBrown', n: 'brown', y: 'blond', g: 'ginger', h: 'grey' };
const FACIAL: Record<string, FacialHair> = { n: 'none', s: 'stubble', m: 'moustache', b: 'beard', g: 'goatee' };
const BUILD: Record<string, Appearance['build']> = { s: 'slim', a: 'average', t: 'stocky' };
const HEIGHT: Record<string, Appearance['height']> = { s: 'short', a: 'average', t: 'tall' };

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, Math.round(v)));
}

function lookup<T>(table: Record<string, T>, key: string, what: string, row: string): T {
  const v = table[key];
  if (v === undefined) throw new Error(`bad ${what} code '${key}' in ${row}`);
  return v;
}

function parseLook(look: string, fielding: Appearance['fieldingHeadwear'], who: string): Appearance {
  if (look.length !== 7) throw new Error(`look code must be 7 chars: ${who}`);
  const skin = Number(look[0]);
  if (!(skin >= 0 && skin <= 5)) throw new Error(`bad skin in ${who}`);
  return {
    skin: skin as SkinTone,
    hair: lookup(HAIR, look[1]!, 'hair', who),
    hairColour: lookup(HAIR_COLOUR, look[2]!, 'hair colour', who),
    facialHair: lookup(FACIAL, look[3]!, 'facial hair', who),
    build: lookup(BUILD, look[4]!, 'build', who),
    height: lookup(HEIGHT, look[5]!, 'height', who),
    battingHeadwear: look[6] === 'c' ? 'cap' : 'helmet',
    fieldingHeadwear: fielding,
  };
}

export function makeShortName(full: string): string {
  const [first, ...rest] = full.split(' ');
  const surname = rest.join(' ');
  const initialled = `${first![0]}. ${surname}`;
  if (initialled.length <= 12) return initialled;
  if (surname.length <= 12) return surname;
  throw new Error(`short name needs an override: ${full}`);
}

function buildBowling(
  spec: string, o: SquadOpts, who: string, rng: ReturnType<typeof createRng>, role: RoleCode,
): BowlingRatings | null {
  if (spec === '') return null;
  const m = /^(FM|F|M|OS|LS|LO|LW)(\d+)(L?)$/.exec(spec);
  if (!m) throw new Error(`bad bowl spec '${spec}' in ${who}`);
  const style = STYLES[m[1]!]!;
  const baseSkill = Number(m[2]);
  const spinArm = SPIN_ARM[style];
  if (spinArm !== undefined && m[3] === 'L') throw new Error(`'L' suffix is for pace only: ${who}`);
  const arm: Hand = spinArm ?? (m[3] === 'L' ? 'L' : 'R');
  const skill = clamp(baseSkill >= 45 ? baseSkill + o.lift : baseSkill, 25, 92);
  const t = Math.max(0, Math.min(1, (skill - 45) / 40));
  const [lo, hi] = TUNING.speedRange[style];
  const speedKph = clamp(lo + t * (hi - lo - 3) + rng.int(0, 3), lo, hi);
  const pool = VARIATIONS_BY_STYLE[style].filter((v) => v !== 'stock');
  const extra = clamp(Math.floor((skill - 38) / 11), 0, pool.length);
  const picked: Variation[] = rng.shuffle(pool).slice(0, extra);
  // Keep the order of VARIATIONS_BY_STYLE so the UI cycles deliveries consistently.
  const variations: Variation[] = ['stock', ...pool.filter((v) => picked.includes(v))];
  const pace = style === 'fast' || style === 'fastMedium' || style === 'medium';
  return {
    style,
    arm,
    skill,
    speedKph,
    movement: clamp(skill + rng.int(-8, 8), 20, 95),
    accuracy: clamp(skill + rng.int(-8, 8), 20, 95),
    stamina: clamp(48 + rng.int(0, 30) - (style === 'fast' ? 6 : 0) - (role === 'a' ? 4 : 0) + (pace ? 0 : 6), 30, 90),
    variations,
  };
}

export function buildPlayer(o: SquadOpts, row: Row, n: number): Player {
  const [name, roleCode, bats, rating, bowlSpec, lookCode, shortOverride] = row;
  const id = `${o.teamId}-${String(n).padStart(2, '0')}`;
  const rng = createRng(hashSeed('silly-point-player', id));
  const role = ROLES[roleCode];

  const tail = rating < 40;
  let vsPace: number;
  let vsSpin: number;
  if (tail) {
    vsPace = clamp(rating + rng.int(-4, 4), 15, 35);
    vsSpin = clamp(rating + rng.int(-4, 4), 15, 35);
  } else {
    // Lift moves bowling fully but batting by half, so weak sides keep recognisable batters.
    const strong = clamp(rating + o.lift * 0.5 + rng.int(-2, 3), roleCode === 'b' ? 60 : 40, 88);
    const weak = clamp(strong - rng.int(4, 12), 30, 88);
    const spinProb = o.spinSkew > 0 ? 0.8 : o.spinSkew < 0 ? 0.2 : 0.5;
    const spinStrong = rng.chance(spinProb);
    vsSpin = spinStrong ? strong : weak;
    vsPace = spinStrong ? weak : strong;
  }
  const power = tail ? rng.int(25, 55) : clamp(rating + rng.int(-14, 10), 20, 92);
  const aggression = clamp(30 + o.aggression * 35 + rng.int(-14, 14) + (tail ? 8 : 0), 10, 95);

  const bowling = buildBowling(bowlSpec, o, `${o.teamId}-${n} ${name}`, rng, roleCode);

  const keeper = roleCode === 'k';
  const fielding = {
    catching: clamp(52 + rng.int(-8, 18) + (keeper ? 12 : 0), 30, 92),
    ground: clamp(50 + rng.int(-10, 18) - (tail ? 5 : 0), 30, 90),
    throwing: clamp(50 + rng.int(-10, 18), 30, 90),
    speed: clamp(50 + rng.int(-12, 18) - (tail ? 6 : 0), 30, 90),
    keeping: keeper ? clamp(65 + rng.int(0, 18) + (rating >= 62 ? 4 : 0), 65, 90) : 0,
  };

  const hat = rng.next();
  const fieldingHeadwear: Appearance['fieldingHeadwear'] = hat < 0.62 ? 'cap' : hat < 0.87 ? 'sunhat' : 'none';

  return {
    id,
    teamId: o.teamId,
    name,
    shortName: shortOverride ?? makeShortName(name),
    role,
    bats,
    batting: { vsPace, vsSpin, power, aggression },
    bowling,
    fielding,
    appearance: parseLook(lookCode, fieldingHeadwear, `${o.teamId}-${n} ${name}`),
  };
}

export function buildSquad(o: SquadOpts, rows: readonly Row[]): Player[] {
  if (rows.length !== 16) throw new Error(`${o.teamId}: squad needs 16 rows, got ${rows.length}`);
  return rows.map((row, i) => buildPlayer(o, row, i + 1));
}
