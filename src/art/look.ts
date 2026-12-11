/** Who a figure is: appearance plus kit, resolved to materials and ramps. */
import type { Appearance, Kit, KitPattern, Player, HairColour, SkinTone } from '../core/types';
import { PALETTE, hexToRgb, mix, ramp, rampOf } from './palette';
import type { Ramp, Rgb } from './palette';

export type CharacterRole = 'batter' | 'keeper' | 'fielder' | 'bowler' | 'umpire';
export type Headwear = 'helmet' | 'cap' | 'sunhat' | 'none' | 'umpireHat';

export interface CharacterLook {
  appearance: Appearance;
  kit: Kit;
  /** 'kit' = the team's kit; 'umpire' = the invented neutral uniform (light coat, dark trousers, broad hat). */
  uniform: 'kit' | 'umpire';
  headwear: Headwear;
  pads: boolean;
  gloves: 'none' | 'batting' | 'keeping';
}

export interface LookOptions {
  role: CharacterRole;
  /** Override what goes on the head. Default: helmet or cap for batters (from the player's setting), field headwear for everyone else. */
  headwear?: Headwear;
  /** Batter facing spin wears a cap by choice; pass 'cap' to force it. */
  batterHeadwear?: 'helmet' | 'cap';
}

export const UMPIRE_APPEARANCE: Appearance = {
  skin: 1, hair: 'receding', hairColour: 'grey', facialHair: 'none', build: 'average', height: 'average',
  battingHeadwear: 'cap', fieldingHeadwear: 'cap',
};

export const UMPIRE_KIT: Kit = {
  shirt: PALETTE.umpCoat, shirtAlt: PALETTE.umpCoat, trousers: PALETTE.umpTrousers, trim: PALETTE.slate,
  cap: PALETTE.umpHat, helmet: PALETTE.umpHat, text: PALETTE.slate, pattern: 'plain',
};

export function lookFor(player: Player, kit: Kit, opts: LookOptions): CharacterLook {
  const a = player.appearance;
  switch (opts.role) {
    case 'batter':
      return {
        appearance: a, kit, uniform: 'kit', pads: true, gloves: 'batting',
        headwear: opts.headwear ?? opts.batterHeadwear ?? a.battingHeadwear,
      };
    case 'keeper':
      return { appearance: a, kit, uniform: 'kit', pads: true, gloves: 'keeping', headwear: opts.headwear ?? (a.fieldingHeadwear === 'none' ? 'none' : a.fieldingHeadwear) };
    case 'umpire':
      return { appearance: { ...UMPIRE_APPEARANCE, skin: a.skin, hair: a.hair === 'bald' ? 'bald' : 'receding', hairColour: 'grey' }, kit: UMPIRE_KIT, uniform: 'umpire', pads: false, gloves: 'none', headwear: 'umpireHat' };
    default:
      return { appearance: a, kit, uniform: 'kit', pads: false, gloves: 'none', headwear: opts.headwear ?? a.fieldingHeadwear };
  }
}

/** A string that identifies a look, for caching. */
const keyCache = new WeakMap<CharacterLook, string>();
export function lookKey(l: CharacterLook): string {
  let k = keyCache.get(l);
  if (k === undefined) {
    const a = l.appearance, t = l.kit;
    k = [a.skin, a.hair, a.hairColour, a.facialHair, a.build, a.height, l.uniform, l.headwear, l.pads ? 1 : 0, l.gloves,
      t.shirt, t.shirtAlt, t.trousers, t.trim, t.cap, t.helmet, t.text, t.pattern].join(',');
    keyCache.set(l, k);
  }
  return k;
}

// ── materials ────────────────────────────────────────────────────────────────
export const M = {
  SKIN: 0, HAIR: 1, SHIRT: 2, SHIRT_ALT: 3, TRIM: 4, TROUSER: 5, PAD: 6, GLOVE: 7, SHOE: 8, HELMET: 9, CAP: 10,
  STEEL: 11, WILLOW: 12, GRIP: 13, BALL: 14, SOLE: 15, HAT: 16, HATBAND: 17, STUBBLE: 18, MOUTH: 19, SEAM: 20,
  TEXT: 21, KEEPGLOVE: 22, SKIN_DARK: 23, WILLOW_DARK: 24, CAP_DARK: 25, HELMET_DARK: 26, HAT_DARK: 27, SKIN_LIGHT: 28,
} as const;
export const MATERIAL_COUNT = 29;

const SKIN: readonly string[] = [PALETTE.skin0, PALETTE.skin1, PALETTE.skin2, PALETTE.skin3, PALETTE.skin4, PALETTE.skin5];
const HAIR: Record<HairColour, string> = {
  black: PALETTE.hairBlack, darkBrown: PALETTE.hairDarkBrown, brown: PALETTE.hairBrown,
  blond: PALETTE.hairBlond, ginger: PALETTE.hairGinger, grey: PALETTE.hairGrey,
};

export function skinRgb(t: SkinTone): Rgb { return hexToRgb(SKIN[t]!); }

const flatRamp = (c: Rgb): Ramp => [c, c, c];

export function buildRamps(look: CharacterLook): Ramp[] {
  const k = look.kit;
  const skin = rampOf(SKIN[look.appearance.skin]!);
  const hair = rampOf(HAIR[look.appearance.hairColour]);
  const out: Ramp[] = new Array<Ramp>(MATERIAL_COUNT);
  out[M.SKIN] = skin;
  out[M.SKIN_DARK] = flatRamp(mix(skin[1], hexToRgb(PALETTE.ink), 0.32));
  out[M.HAIR] = hair;
  out[M.SHIRT] = rampOf(k.shirt);
  out[M.SHIRT_ALT] = rampOf(k.shirtAlt);
  out[M.TRIM] = rampOf(k.trim);
  out[M.TROUSER] = rampOf(k.trousers);
  out[M.PAD] = rampOf(PALETTE.padWhite);
  out[M.GLOVE] = rampOf(PALETTE.padWhite);
  out[M.KEEPGLOVE] = rampOf(PALETTE.gloveTan);
  out[M.SHOE] = rampOf(PALETTE.white);
  out[M.HELMET] = rampOf(k.helmet);
  out[M.CAP] = rampOf(k.cap);
  out[M.STEEL] = rampOf(PALETTE.steel);
  out[M.WILLOW] = rampOf(PALETTE.willow);
  out[M.WILLOW_DARK] = flatRamp(hexToRgb(PALETTE.willowDark));
  out[M.GRIP] = rampOf(PALETTE.grip);
  out[M.BALL] = rampOf(PALETTE.ballRed);
  out[M.SEAM] = flatRamp(hexToRgb(PALETTE.ballWhite));
  out[M.SOLE] = flatRamp(hexToRgb(PALETTE.charcoal));
  out[M.HAT] = look.uniform === 'umpire' ? rampOf(PALETTE.umpHat) : rampOf(k.cap);
  out[M.HATBAND] = look.uniform === 'umpire' ? rampOf(PALETTE.silver) : rampOf(k.trim);
  out[M.STUBBLE] = flatRamp(mix(skin[1], hair[1], 0.45));
  out[M.MOUTH] = flatRamp(mix(skin[2], hexToRgb(PALETTE.ink), 0.2));
  out[M.TEXT] = flatRamp(hexToRgb(k.text));
  out[M.CAP_DARK] = flatRamp(out[M.CAP]![2]);
  out[M.HELMET_DARK] = flatRamp(out[M.HELMET]![2]);
  out[M.HAT_DARK] = flatRamp(out[M.HAT]![2]);
  out[M.SKIN_LIGHT] = flatRamp(skin[0]);
  return out;
}

/** Shirt pattern in body space: u = across the torso (right +), v = up the torso from the hip. True = alternate colour. */
export function patternFn(p: KitPattern): ((u: number, v: number) => boolean) | null {
  switch (p) {
    case 'plain': return null;
    case 'shoulderBands': return (_u, v) => v >= 24;
    case 'diagonalSash': return (u, v) => Math.abs(v - (16 + 0.8 * u)) < 4.4;
    case 'chevrons': return (u, v) => { const d = v + 0.55 * Math.abs(u); return (d >= 19 && d < 23.5) || (d >= 27 && d < 30.5); };
    case 'pinstripes': return (u) => ((u + 60) % 6.2) < 1.7;
    case 'sidePanels': return (u) => Math.abs(u) > 8.4;
    case 'splash': return (u, v) => v < 8 + 7.5 * (0.5 + 0.5 * Math.sin(u * 0.42 + 1.1));
    case 'halves': return (u) => u < 0;
  }
}

export { ramp };
