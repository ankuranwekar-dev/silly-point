/**
 * Bitmap font model built from the raw art in fontglyphs.ts. Pure (no DOM).
 * Coordinates: text is positioned by the top-left of its line box.
 */
import { BIG_ART, GLYPH_ALIASES, SCORE_ART, SMALL_ART } from './fontglyphs';

export type FontName = 'small' | 'big' | 'score';

export interface Glyph {
  width: number;
  height: number;
  /** Pixels to move the pen after this glyph. */
  advance: number;
  /** '#' is ink. */
  rows: readonly string[];
}

export interface BitmapFont {
  name: FontName;
  /** Distance between baselines of consecutive lines. */
  lineHeight: number;
  /** Height of the tallest normal glyph (cap height). */
  capHeight: number;
  /** Glyph for a character; falls back to '?' (or blank) when missing. */
  glyph(ch: string): Glyph;
  /** True when the font draws this character itself (not the fallback). */
  has(ch: string): boolean;
}

function parseRows(art: string): string[] {
  if (art.includes('/')) return art.split('/');
  return art.split('\n').map((s) => s.trim()).filter((s) => s.length > 0);
}

function makeFont(
  name: FontName,
  lineHeight: number,
  capHeight: number,
  glyphs: Map<string, Glyph>,
  fallback: Glyph,
  upperFallback: boolean,
): BitmapFont {
  const lookup = (ch: string): Glyph | undefined => {
    const c = GLYPH_ALIASES[ch] ?? ch;
    const direct = glyphs.get(c);
    if (direct) return direct;
    return upperFallback ? glyphs.get(c.toUpperCase()) : undefined;
  };
  return {
    name, lineHeight, capHeight,
    glyph: (ch) => lookup(ch) ?? fallback,
    has: (ch) => lookup(ch) !== undefined,
  };
}

function buildSmall(): BitmapFont {
  const glyphs = new Map<string, Glyph>();
  for (const [ch, art] of Object.entries(SMALL_ART)) {
    const rows = parseRows(art);
    glyphs.set(ch, { width: 5, height: rows.length, advance: 6, rows });
  }
  return makeFont('small', 10, 7, glyphs, glyphs.get('?')!, false);
}

function buildBig(): BitmapFont {
  const glyphs = new Map<string, Glyph>();
  for (const [ch, art] of Object.entries(BIG_ART)) {
    const rows = parseRows(art);
    const width = rows[0]!.length;
    glyphs.set(ch, { width, height: rows.length, advance: ch === ' ' ? 5 : width + 2, rows });
  }
  return makeFont('big', 15, 12, glyphs, glyphs.get('?')!, true);
}

function buildScore(): BitmapFont {
  const glyphs = new Map<string, Glyph>();
  for (const [ch, rows] of Object.entries(SCORE_ART)) {
    const width = rows[0]!.length;
    const advance = /[0-9]/.test(ch) || ch === '-' ? 8 : width + 2;
    glyphs.set(ch, { width, height: rows.length, advance, rows });
  }
  const blank: Glyph = { width: 0, height: 12, advance: 4, rows: Array.from({ length: 12 }, () => '') };
  return makeFont('score', 14, 12, glyphs, blank, false);
}

const cache = new Map<FontName, BitmapFont>();

export function getFont(name: FontName): BitmapFont {
  let f = cache.get(name);
  if (!f) {
    f = name === 'small' ? buildSmall() : name === 'big' ? buildBig() : buildScore();
    cache.set(name, f);
  }
  return f;
}

export interface TextMetrics { width: number; height: number; lines: number }

/** Width of the widest line and total height of a (possibly multi-line) string. */
export function measureText(font: BitmapFont, str: string): TextMetrics {
  const lines = str.split('\n');
  let width = 0;
  for (const line of lines) {
    let w = 0;
    for (const ch of line) w += font.glyph(ch).advance;
    width = Math.max(width, w);
  }
  return { width, height: (lines.length - 1) * font.lineHeight + font.capHeight, lines: lines.length };
}

/** Width of one line (no newline handling). */
export function lineWidth(font: BitmapFont, line: string): number {
  let w = 0;
  for (const ch of line) w += font.glyph(ch).advance;
  return w;
}

export interface PlacedGlyph { ch: string; glyph: Glyph; x: number; y: number }

/** Positions each glyph of a single left-aligned line starting at (0, lineIndex*lineHeight). */
export function placeLine(font: BitmapFont, line: string, lineIndex = 0): PlacedGlyph[] {
  const out: PlacedGlyph[] = [];
  let x = 0;
  for (const ch of line) {
    const glyph = font.glyph(ch);
    out.push({ ch, glyph, x, y: lineIndex * font.lineHeight });
    x += glyph.advance;
  }
  return out;
}

export type Rgba = readonly [number, number, number, number];

/**
 * Rasterise text to an RGBA buffer, optionally with a 1 px drop shadow.
 * Used by the specimen tool; the browser renderer builds glyph canvases from the same rows.
 */
export function rasteriseText(
  font: BitmapFont, str: string, ink: Rgba, shadow?: Rgba,
): { width: number; height: number; data: Uint8ClampedArray } {
  const m = measureText(font, str);
  const pad = shadow ? 1 : 0;
  const width = Math.max(1, m.width + pad);
  const height = Math.max(1, m.height + 2 + pad); // +2: descender rows
  const data = new Uint8ClampedArray(width * height * 4);
  const plot = (x: number, y: number, c: Rgba): void => {
    if (x < 0 || y < 0 || x >= width || y >= height) return;
    data.set(c, (y * width + x) * 4);
  };
  const draw = (dx: number, dy: number, c: Rgba): void => {
    str.split('\n').forEach((line, li) => {
      for (const p of placeLine(font, line, li)) {
        p.glyph.rows.forEach((row, ry) => {
          for (let rx = 0; rx < row.length; rx++) if (row[rx] === '#') plot(p.x + rx + dx, p.y + ry + dy, c);
        });
      }
    });
  };
  if (shadow) draw(1, 1, shadow);
  draw(0, 0, ink);
  return { width, height, data };
}

export const PRINTABLE_ASCII: string = Array.from({ length: 95 }, (_, i) => String.fromCharCode(32 + i)).join('');
