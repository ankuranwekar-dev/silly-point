/** Renders one pose of one figure to a PixelImage at a given standing height. */
import type { PixelImage } from '../core/types';
import { buildFigure } from './figure';
import type { View } from './figure';
import { GROUPS } from './builder';
import { buildRamps, patternFn, M } from './look';
import type { CharacterLook } from './look';
import { PALETTE, hexToRgb } from './palette';
import type { Pose } from './pose';
import { rasterise } from './raster';
import { TUNING } from './tuning';

/** The canvas around the anchor in rig units, per role: fixed so frames never jitter. */
export interface Canvas { left: number; right: number; up: number; down: number; /** rig units that equal heightPx */ ref: number }

const OUTLINE = hexToRgb(PALETTE.ink);

export function renderFigure(view: View, pose: Pose, look: CharacterLook, canvas: Canvas, heightPx: number): PixelImage {
  const app = look.appearance;
  const hf = TUNING.height[app.height] * TUNING.build[app.build].height;
  // 2 px of the requested height are the outline (1 above, 1 below)
  const scale = ((heightPx - 2) * hf) / canvas.ref;
  const ox = Math.ceil(canvas.left * scale) + 2;
  const oy = Math.ceil(canvas.up * scale) + 2;
  const w = ox + Math.ceil(canvas.right * scale) + 2;
  const h = oy + Math.ceil(canvas.down * scale) + 2;
  const fig = buildFigure(view, pose, look, scale, heightPx);
  const rootX = Math.round(pose.hx * scale) / scale - pose.hx; // snap the pelvis to a whole pixel to stop shimmer
  void rootX;
  return rasterise({
    parts: fig.builder.sorted(),
    stamps: fig.builder.stamps,
    groups: GROUPS,
    ramps: buildRamps(look),
    shirtMat: M.SHIRT, shirtAltMat: M.SHIRT_ALT,
    alt: patternFn(look.kit.pattern),
    frame: fig.frame,
    outline: OUTLINE,
  }, { w, h, ox, oy, scale, sizePx: heightPx });
}
