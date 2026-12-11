/** Maps (role, anim) to an animation definition and a canvas. */
import type { BatterAnim, BowlerAnim, FielderAnim, KeeperAnim, UmpireAnim } from '../core/types';
import type { AnimDef } from './animdef';
import { BATTER_ANIMS } from './anims/batter';
import { bowlerAnims } from './anims/bowler';
import { FIELDER_ANIMS, KEEPER_ANIMS } from './anims/keeper';
import { UMPIRE_ANIMS } from './anims/umpire';
import type { CharacterRole } from './look';
import type { Canvas } from './render';

export type BowlerType = 'pace' | 'spin';
export type AnimName = BatterAnim | BowlerAnim | KeeperAnim | FielderAnim | UmpireAnim;

const CANVAS: Record<CharacterRole, Canvas> = {
  batter: { left: 78, right: 70, up: 168, down: 8, ref: 100 },
  keeper: { left: 110, right: 110, up: 128, down: 16, ref: 88 },
  fielder: { left: 110, right: 110, up: 140, down: 16, ref: 88 },
  bowler: { left: 60, right: 60, up: 142, down: 8, ref: 100 },
  umpire: { left: 64, right: 64, up: 130, down: 6, ref: 100 },
};

export function canvasFor(role: CharacterRole, bt: BowlerType): Canvas {
  const c = CANVAS[role];
  // spinners are shorter and slighter than pace bowlers
  return role === 'bowler' ? { ...c, ref: bt === 'spin' ? 104 : 98 } : c;
}

const bowlerCache: Partial<Record<BowlerType, Record<BowlerAnim, AnimDef>>> = {};

export function animDef(role: CharacterRole, anim: AnimName, bt: BowlerType = 'pace'): AnimDef | undefined {
  switch (role) {
    case 'batter': return (BATTER_ANIMS as Record<string, AnimDef | undefined>)[anim];
    case 'keeper': return (KEEPER_ANIMS as Record<string, AnimDef | undefined>)[anim];
    case 'fielder': return (FIELDER_ANIMS as Record<string, AnimDef | undefined>)[anim];
    case 'umpire': return (UMPIRE_ANIMS as Record<string, AnimDef | undefined>)[anim];
    case 'bowler': {
      const t = (bowlerCache[bt] ??= bowlerAnims(bt));
      return (t as Record<string, AnimDef | undefined>)[anim];
    }
  }
}

export const ANIM_NAMES: Record<CharacterRole, readonly string[]> = {
  batter: Object.keys(BATTER_ANIMS),
  keeper: Object.keys(KEEPER_ANIMS),
  fielder: Object.keys(FIELDER_ANIMS),
  umpire: Object.keys(UMPIRE_ANIMS),
  bowler: Object.keys(bowlerAnims('pace')),
};
