/**
 * Putting characters, stumps and the ball on screen through the one camera projection.
 * Characters come from the art rig at stepped sizes (the 90s "sprite zoom"): the nearer the
 * figure, the bigger the pre-drawn size that is swapped in.
 */
import { characterFrame, animInfo, lookFor, prop } from '../../art';
import type { AnimName, BowlerType, CharacterLook, CharacterRole } from '../../art';
import type { Kit, Player } from '../../core';
import type { Renderer } from '../../engine';
import { project } from './camera';
import { SPRITES } from './tuning';

/** Sprite height in px for a figure `heightM` tall at this projection scale, snapped to the zoom steps. */
export function spriteHeight(heightM: number, scalePxPerM: number): number {
  const raw = heightM * scalePxPerM;
  const step = Math.max(1, Math.round(SPRITES.step));
  const snapped = Math.round(raw / step) * step;
  return Math.max(SPRITES.minHeight, Math.min(SPRITES.maxHeight, snapped));
}

const lookCache = new Map<string, CharacterLook>();

/** One look object per (player, role, kit) so the art's frame cache keeps hitting. */
export function cachedLook(player: Player, kit: Kit, role: CharacterRole): CharacterLook {
  const key = `${player.id}|${role}|${kit.shirt}|${kit.cap}|${kit.helmet}|${kit.pattern}`;
  let look = lookCache.get(key);
  if (!look) {
    look = lookFor(player, kit, { role });
    lookCache.set(key, look);
    if (lookCache.size > 120) lookCache.clear();
  }
  return look;
}

export interface FigureDraw {
  role: CharacterRole;
  anim: AnimName;
  /** Time into the animation in seconds, or an explicit frame. */
  frame: number;
  look: CharacterLook;
  x: number;
  y: number;
  heightM: number;
  flip?: boolean;
  bowlerType?: BowlerType;
  /** Draw the soft ground shadow. */
  shadow?: boolean;
}

/** Frame index for a looping or one-shot animation from elapsed seconds. */
export function frameAt(role: CharacterRole, anim: AnimName, seconds: number, bowlerType?: BowlerType): number {
  const info = animInfo(role, anim, { bowlerType });
  const f = Math.floor(Math.max(0, seconds) * info.fps);
  return info.loop ? f % info.frames : Math.min(f, info.frames - 1);
}

/** Frame index from a 0..1 progress through a non-looping animation. */
export function frameFromProgress(role: CharacterRole, anim: AnimName, progress: number, bowlerType?: BowlerType): number {
  const info = animInfo(role, anim, { bowlerType });
  return Math.round(Math.max(0, Math.min(1, progress)) * (info.frames - 1));
}

export function drawFigure(r: Renderer, f: FigureDraw): { sx: number; sy: number; heightPx: number } {
  const p = project(f.x, f.y, 0);
  const h = spriteHeight(f.heightM, p.scale);
  if (f.shadow !== false) {
    const w = Math.max(6, Math.round(0.95 * p.scale));
    r.image(prop('ballShadow', { widthPx: w }), p.sx, p.sy, { alpha: 0.9 });
  }
  const img = characterFrame({ role: f.role, anim: f.anim, frame: f.frame, heightPx: h, look: f.look, bowlerType: f.bowlerType });
  r.image(img, p.sx, p.sy, { flipX: f.flip === true });
  return { sx: p.sx, sy: p.sy, heightPx: h };
}

export function drawStumps(r: Renderer, y: number, state: 'standing' | 'hit' | 'cartwheel' = 'standing', frame = 0): void {
  const p = project(0, y, 0);
  const h = Math.max(SPRITES.stumpsMinPx, Math.round(0.711 * p.scale));
  r.image(prop('stumps', { heightPx: h, state, frame }), p.sx, p.sy);
}

/** Ball diameter in px at this depth: the real ball is far too small to see, so it is boosted and clamped. */
export function ballPixels(scalePxPerM: number): number {
  return Math.max(SPRITES.ballMinPx, Math.min(SPRITES.ballMaxPx, Math.round(0.072 * scalePxPerM * SPRITES.ballBoost)));
}

export function drawBall(r: Renderer, x: number, y: number, z: number, white: boolean): { sx: number; sy: number } | null {
  const g = project(x, y, 0);
  const b = project(x, y, z);
  if (!b.visible) return null;
  const px = ballPixels(b.scale);
  // The shadow fades and shrinks with height so the ball's height reads against the ground.
  const lift = Math.min(1, z / 3.2);
  r.image(prop('ballShadow', { widthPx: Math.max(3, Math.round(px * (2.4 - 0.7 * lift))) }), g.sx, g.sy, { alpha: 1 - 0.45 * lift });
  r.image(prop('ball', { sizePx: px, ball: white ? 'white' : 'red' }), b.sx, b.sy);
  return { sx: b.sx, sy: b.sy };
}
