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
}

export const NO_INSETS: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

/**
 * Largest whole-number device-pixel scale that fits the safe area, picture centred in it.
 * Below 1x (tiny windows) we fall back to a fractional scale so nothing is cropped.
 */
export function computeLayout(cssWidth: number, cssHeight: number, dpr: number, insets: Insets = NO_INSETS): Layout {
  const deviceWidth = Math.max(1, Math.round(cssWidth * dpr));
  const deviceHeight = Math.max(1, Math.round(cssHeight * dpr));
  const safeL = Math.round(insets.left * dpr);
  const safeR = Math.round(insets.right * dpr);
  const safeT = Math.round(insets.top * dpr);
  const safeB = Math.round(insets.bottom * dpr);
  const availW = Math.max(1, deviceWidth - safeL - safeR);
  const availH = Math.max(1, deviceHeight - safeT - safeB);
  const fit = Math.min(availW / SCREEN_W, availH / SCREEN_H);
  const scale = fit >= 1 ? Math.floor(fit) : fit;
  const w = Math.round(SCREEN_W * scale);
  const h = Math.round(SCREEN_H * scale);
  const x = safeL + Math.floor((availW - w) / 2);
  const y = safeT + Math.floor((availH - h) / 2);
  const deviceGame = { x, y, w, h };
  const game = { x: x / dpr, y: y / dpr, w: w / dpr, h: h / dpr };
  return {
    cssWidth, cssHeight, dpr, deviceWidth, deviceHeight, scale, game, deviceGame,
    gutters: {
      left: game.x,
      right: cssWidth - game.x - game.w,
      top: game.y,
      bottom: cssHeight - game.y - game.h,
    },
    insets,
  };
}
