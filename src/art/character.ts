/** characterFrame(): pose sampling, rendering and the frame cache. */
import type { PixelImage } from '../core/types';
import type { AnimDef } from './animdef';
import type { View } from './figure';
import { lookKey } from './look';
import type { CharacterLook, CharacterRole } from './look';
import { BASE_POSE, samplePose } from './pose';
import { renderFigure } from './render';
import { animDef, canvasFor } from './registry';
import type { AnimName, BowlerType } from './registry';
import { TUNING } from './tuning';

export interface CharacterRequest {
  role: CharacterRole;
  anim: AnimName;
  /** Frame index; looping animations wrap, others clamp to the last frame. */
  frame: number;
  /** Ignored if it differs from the animation's own view (each animation is drawn in one view). */
  view?: View;
  /** Standing height of the figure in px, outline included. */
  heightPx: number;
  look: CharacterLook;
  /** Bowlers only. Default 'pace'. */
  bowlerType?: BowlerType;
}

export interface AnimInfo {
  frames: number;
  fps: number;
  loop: boolean;
  view: View;
  markers: { contact?: number; land?: number; release?: number };
}

export function animInfo(role: CharacterRole, anim: AnimName, opts: { bowlerType?: BowlerType } = {}): AnimInfo {
  const def = animDef(role, anim, opts.bowlerType ?? 'pace');
  if (!def) throw new Error(`art: no animation '${anim}' for role '${role}'`);
  return { frames: def.frames, fps: def.fps, loop: def.loop, view: def.view, markers: markerFrames(def) };
}

function markerFrames(def: AnimDef): AnimInfo['markers'] {
  const out: AnimInfo['markers'] = {};
  const m = def.markers;
  if (!m) return out;
  const f = (t: number) => Math.round(t * (def.loop ? def.frames : def.frames - 1));
  if (m.contact !== undefined) out.contact = f(m.contact);
  if (m.land !== undefined) out.land = f(m.land);
  if (m.release !== undefined) out.release = f(m.release);
  return out;
}

const cache = new Map<string, PixelImage>();
let cacheBytes = 0;
export const cacheStats = { hits: 0, misses: 0 };

export function clearCharacterCache(): void { cache.clear(); cacheBytes = 0; cacheStats.hits = 0; cacheStats.misses = 0; }

export function characterFrame(req: CharacterRequest): PixelImage {
  const bt = req.bowlerType ?? 'pace';
  const def = animDef(req.role, req.anim, bt);
  if (!def) throw new Error(`art: no animation '${req.anim}' for role '${req.role}'`);
  const frames = def.frames;
  const f = def.loop ? ((req.frame % frames) + frames) % frames : Math.min(Math.max(Math.round(req.frame), 0), frames - 1);
  const h = Math.round(req.heightPx);
  const key = `${req.role}|${req.anim}|${f}|${h}|${bt}|${lookKey(req.look)}`;
  const hit = cache.get(key);
  if (hit) { cacheStats.hits++; return hit; }
  cacheStats.misses++;
  const t = def.loop ? f / frames : frames > 1 ? f / (frames - 1) : 0;
  const pose = samplePose({ ...BASE_POSE, ...def.base }, def.keys, t);
  const img = renderFigure(def.view, pose, req.look, canvasFor(req.role, bt), h);
  const bytes = img.data.length;
  while (cacheBytes + bytes > TUNING.cacheBytes && cache.size > 0) {
    const first = cache.keys().next().value as string;
    cacheBytes -= cache.get(first)!.data.length;
    cache.delete(first);
  }
  cache.set(key, img);
  cacheBytes += bytes;
  return img;
}
