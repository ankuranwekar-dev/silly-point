import type { PixelImage } from '../core/types';
import type { FontName } from './fontdata';
import { getFont, measureText } from './fontdata';
import type { TextAlign } from './textdraw';
import { drawText } from './textdraw';

export interface ImageOptions { flipX?: boolean; alpha?: number; scale?: number }
export interface TextOptions {
  font?: FontName;
  colour?: string;
  align?: TextAlign;
  /** true = black shadow, or give a colour. */
  shadow?: boolean | string;
}

/** Draws into the 384x216 game buffer. All coordinates are whole game pixels. */
export interface Renderer {
  readonly ctx: CanvasRenderingContext2D;
  readonly width: number;
  readonly height: number;
  clear(colour?: string): void;
  /** Fill and/or outline (outline is drawn inside the rectangle). */
  rect(x: number, y: number, w: number, h: number, fill: string | null, outline?: string): void;
  line(x0: number, y0: number, x1: number, y1: number, colour: string): void;
  /** Draws at the image's anchor point. */
  image(img: PixelImage, x: number, y: number, opts?: ImageOptions): void;
  /** (x, y) is the top-left of the line box; with align centre/right it is the anchor on that side. */
  text(str: string, x: number, y: number, opts?: TextOptions): void;
  measure(str: string, font?: FontName): { width: number; height: number };
  withAlpha(alpha: number, fn: () => void): void;
  clip(x: number, y: number, w: number, h: number, fn: () => void): void;
}

const imageCache = new WeakMap<PixelImage, HTMLCanvasElement>();

function imageCanvas(img: PixelImage): HTMLCanvasElement {
  let c = imageCache.get(img);
  if (!c) {
    c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d')!.putImageData(new ImageData(new Uint8ClampedArray(img.data), img.width, img.height), 0, 0);
    imageCache.set(img, c);
  }
  return c;
}

export function createRenderer(ctx: CanvasRenderingContext2D, width: number, height: number): Renderer {
  ctx.imageSmoothingEnabled = false;
  return {
    ctx, width, height,
    clear(colour = '#000') {
      ctx.fillStyle = colour;
      ctx.fillRect(0, 0, width, height);
    },
    rect(x, y, w, h, fill, outline) {
      if (fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
      if (outline) {
        ctx.fillStyle = outline;
        ctx.fillRect(x, y, w, 1);
        ctx.fillRect(x, y + h - 1, w, 1);
        ctx.fillRect(x, y + 1, 1, h - 2);
        ctx.fillRect(x + w - 1, y + 1, 1, h - 2);
      }
    },
    line(x0, y0, x1, y1, colour) {
      // Bresenham: canvas strokes anti-alias, which would break the pixel look.
      ctx.fillStyle = colour;
      let x = Math.round(x0), y = Math.round(y0);
      const ex = Math.round(x1), ey = Math.round(y1);
      const dx = Math.abs(ex - x), dy = -Math.abs(ey - y);
      const sx = x < ex ? 1 : -1, sy = y < ey ? 1 : -1;
      let err = dx + dy;
      for (;;) {
        ctx.fillRect(x, y, 1, 1);
        if (x === ex && y === ey) break;
        const e2 = 2 * err;
        if (e2 >= dy) { err += dy; x += sx; }
        if (e2 <= dx) { err += dx; y += sy; }
      }
    },
    image(img, x, y, opts = {}) {
      const s = opts.scale ?? 1;
      const c = imageCanvas(img);
      const prevAlpha = ctx.globalAlpha;
      if (opts.alpha !== undefined) ctx.globalAlpha = prevAlpha * opts.alpha;
      const ox = Math.round(x), oy = Math.round(y);
      if (opts.flipX) {
        ctx.save();
        ctx.translate(ox, oy);
        ctx.scale(-s, s);
        ctx.drawImage(c, -img.anchorX, -img.anchorY);
        ctx.restore();
      } else {
        ctx.drawImage(c, ox - img.anchorX * s, oy - img.anchorY * s, img.width * s, img.height * s);
      }
      ctx.globalAlpha = prevAlpha;
    },
    text(str, x, y, opts = {}) {
      const shadow = opts.shadow === true ? '#000' : opts.shadow || null;
      drawText(ctx, str, x, y, {
        font: opts.font ?? 'small', colour: opts.colour ?? '#fff', align: opts.align ?? 'left', shadow, scale: 1,
      });
    },
    measure(str, font = 'small') {
      const m = measureText(getFont(font), str);
      return { width: m.width, height: m.height };
    },
    withAlpha(alpha, fn) {
      const prev = ctx.globalAlpha;
      ctx.globalAlpha = prev * alpha;
      try { fn(); } finally { ctx.globalAlpha = prev; }
    },
    clip(x, y, w, h, fn) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      try { fn(); } finally { ctx.restore(); }
    },
  };
}
