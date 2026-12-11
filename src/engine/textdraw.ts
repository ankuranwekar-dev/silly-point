/** Draws bitmap-font text onto any 2D context, with cached per-glyph canvases. */
import type { FontName } from './fontdata';
import { getFont, lineWidth, placeLine } from './fontdata';

export type TextAlign = 'left' | 'center' | 'right';

type Ctx2D = CanvasRenderingContext2D | OffscreenCanvasRenderingContext2D;

const glyphCache = new Map<string, HTMLCanvasElement>();

function glyphCanvas(font: FontName, ch: string, colour: string): HTMLCanvasElement {
  const key = `${font}|${colour}|${ch}`;
  let c = glyphCache.get(key);
  if (c) return c;
  const g = getFont(font).glyph(ch);
  c = document.createElement('canvas');
  c.width = Math.max(1, g.width);
  c.height = Math.max(1, g.height);
  const x = c.getContext('2d')!;
  x.fillStyle = colour;
  g.rows.forEach((row, y) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '#') x.fillRect(i, y, 1, 1);
  });
  glyphCache.set(key, c);
  return c;
}

export interface DrawTextOptions {
  font: FontName;
  colour: string;
  align: TextAlign;
  /** Shadow colour, or null for none. */
  shadow: string | null;
  /** Integer pixel multiplier (1 in the game buffer; more for device-resolution UI). */
  scale: number;
}

/** (x, y) is the top-left of the first line box (or its anchor for centre/right alignment). */
export function drawText(ctx: Ctx2D, str: string, x: number, y: number, o: DrawTextOptions): void {
  const font = getFont(o.font);
  const s = o.scale;
  const prev = ctx.imageSmoothingEnabled;
  ctx.imageSmoothingEnabled = false;
  str.split('\n').forEach((line, li) => {
    const w = lineWidth(font, line);
    const ox = o.align === 'center' ? Math.round(x - (w * s) / 2) : o.align === 'right' ? Math.round(x - w * s) : Math.round(x);
    const oy = Math.round(y);
    const passes: Array<[string, number]> = o.shadow ? [[o.shadow, s], [o.colour, 0]] : [[o.colour, 0]];
    for (const [colour, off] of passes) {
      for (const p of placeLine(font, line, li)) {
        if (p.glyph.width === 0) continue;
        const cv = glyphCanvas(o.font, p.ch, colour);
        ctx.drawImage(cv, ox + p.x * s + off, oy + p.y * s + off, cv.width * s, cv.height * s);
      }
    }
  });
  ctx.imageSmoothingEnabled = prev;
}
