/** Pure screen-fit maths. No DOM. */
import { SCREEN_H, SCREEN_W } from '../core/constants';

export interface Insets { top: number; right: number; bottom: number; left: number }
export interface Rect { x: number; y: number; w: number; h: number }

export interface Layout {
  cssWidth: number;
  cssHeight: number;
  dpr: number;
  deviceWidth: number;
  deviceHeight: number;
  /** Device pixels per game pixel. A whole number whenever the screen is big enough (>= 1). */
  scale: number;
  /** Game picture in CSS pixels. */
  game: Rect;
  /** Game picture in device pixels (what the blit uses). */
  deviceGame: Rect;
  /** Free space between the picture and each screen edge, CSS px (includes any safe-area inset). */
  gutters: Insets;
  /** Safe-area insets, CSS px. */
  insets: Insets;
  /**
   * 'off': touch controls hidden. 'gutter': the scale was chosen so both control clusters fit
   * entirely beside the picture. 'overlay': no such scale is tall enough, so controls float over it.
   */
  touchMode: 'off' | 'gutter' | 'overlay';
}

/** Narrowest side gutter (css px, inside the safe area) that holds a whole control cluster. */
export const GUTTER_NEED = 108;
/** A touch layout must not shrink the picture below this share of the viewport height. */
export const MIN_PICTURE_HEIGHT_SHARE = 0.62;

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

function build(
  cssWidth: number, cssHeight: number, dpr: number, insets: Insets, scale: number,
  touchMode: Layout['touchMode'],
): Layout {
  const deviceWidth = Math.max(1, Math.round(cssWidth * dpr));
  const deviceHeight = Math.max(1, Math.round(cssHeight * dpr));
  const safeL = Math.round(insets.left * dpr);
  const safeT = Math.round(insets.top * dpr);
  const availW = Math.max(1, deviceWidth - safeL - Math.round(insets.right * dpr));
  const availH = Math.max(1, deviceHeight - safeT - Math.round(insets.bottom * dpr));
  const w = Math.round(SCREEN_W * scale);
  const h = Math.round(SCREEN_H * scale);
  const x = safeL + Math.floor((availW - w) / 2);
  const y = safeT + Math.floor((availH - h) / 2);
  const game = { x: x / dpr, y: y / dpr, w: w / dpr, h: h / dpr };
  return {
    cssWidth, cssHeight, dpr, deviceWidth, deviceHeight, scale, game, deviceGame: { x, y, w, h },
    gutters: {
      left: game.x, right: cssWidth - game.x - game.w, top: game.y, bottom: cssHeight - game.y - game.h,
    },
    insets, touchMode,
  };
}

/**
 * Largest whole-number device-pixel scale that fits the safe area, picture centred in it.
 * Below 1x (tiny windows) we fall back to a fractional scale so nothing is cropped.
 *
 * With `touch` on, prefer the largest scale whose side gutters (inside the safe area) can each
 * hold a control cluster entirely; if that would leave the picture shorter than
 * MIN_PICTURE_HEIGHT_SHARE of the viewport, use the largest scale and overlay the controls.
 */
export function computeLayout(
  cssWidth: number, cssHeight: number, dpr: number, insets: Insets = NO_INSETS, touch = false,
): Layout {
  const availW = Math.max(1, Math.round(cssWidth * dpr) - Math.round((insets.left + insets.right) * dpr));
  const availH = Math.max(1, Math.round(cssHeight * dpr) - Math.round((insets.top + insets.bottom) * dpr));
  const fit = Math.min(availW / SCREEN_W, availH / SCREEN_H);
  const maxScale = fit >= 1 ? Math.floor(fit) : fit;
  if (!touch) return build(cssWidth, cssHeight, dpr, insets, maxScale, 'off');
  for (let s = Math.floor(maxScale); s >= 1; s--) {
    const gutter = (availW - SCREEN_W * s) / 2 / dpr;
    if (gutter < GUTTER_NEED) continue;
    if ((SCREEN_H * s) / dpr < MIN_PICTURE_HEIGHT_SHARE * cssHeight) break; // smaller scales only get shorter
    return build(cssWidth, cssHeight, dpr, insets, s, 'gutter');
  }
  return build(cssWidth, cssHeight, dpr, insets, maxScale, 'overlay');
}
