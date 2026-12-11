/** Presentation-canvas drawing: whole-number blit, CRT filter, touch controls (device resolution). */
import { SCREEN_H, SCREEN_W } from '../core/constants';
import type { Action } from '../core/types';
import type { Layout } from './layout';
import { drawText } from './textdraw';
import type { TouchGeometry } from './touchgeom';
import { dpadDir } from './touchgeom';
import { getFont, lineWidth } from './fontdata';

let crtCache: { key: string; canvas: HTMLCanvasElement } | null = null;

/** Scanlines (one dark device row per game row) plus a faint vignette. Built once per size. */
function crtOverlay(l: Layout): HTMLCanvasElement {
  const { w, h } = l.deviceGame;
  const key = `${w}x${h}@${l.scale}`;
  if (crtCache?.key === key) return crtCache.canvas;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const x = c.getContext('2d')!;
  const s = Math.max(1, Math.round(l.scale));
  const dark = Math.max(1, Math.round(s / 3));
  x.fillStyle = 'rgba(0,0,0,0.16)';
  for (let gy = 0; gy < SCREEN_H; gy++) x.fillRect(0, gy * s + (s - dark), w, dark);
  const g = x.createRadialGradient(w / 2, h / 2, h * 0.45, w / 2, h / 2, w * 0.7);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(1, 'rgba(0,0,0,0.22)');
  x.fillStyle = g;
  x.fillRect(0, 0, w, h);
  crtCache = { key, canvas: c };
  return c;
}

export function blit(ctx: CanvasRenderingContext2D, buffer: HTMLCanvasElement, l: Layout, crt: boolean): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, l.deviceWidth, l.deviceHeight);
  ctx.imageSmoothingEnabled = false;
  const g = l.deviceGame;
  ctx.drawImage(buffer, 0, 0, SCREEN_W, SCREEN_H, g.x, g.y, g.w, g.h);
  if (crt) ctx.drawImage(crtOverlay(l), g.x, g.y);
}

export interface TouchDrawState {
  geom: TouchGeometry;
  layout: Layout;
  isDown(a: Action): boolean;
  dpadPointer: { dx: number; dy: number } | null;
}

/** Controls are drawn with device-pixel geometry so edges stay crisp at any dpr. */
export function drawTouchControls(ctx: CanvasRenderingContext2D, st: TouchDrawState): void {
  const { geom, layout } = st;
  const d = layout.dpr;
  const gr = layout.game;
  const overlapsPicture = (cx: number, cy: number, r: number): boolean =>
    cx + r > gr.x && cx - r < gr.x + gr.w && cy + r > gr.y && cy - r < gr.y + gr.h;
  ctx.setTransform(1, 0, 0, 1, 0, 0);

  const pad = geom.dpad;
  if (pad) {
    const a = overlapsPicture(pad.cx, pad.cy, pad.r) ? 0.5 : 1;
    ctx.globalAlpha = a;
    circle(ctx, pad.cx * d, pad.cy * d, pad.r * d, 'rgba(24,28,56,0.9)', '#8f9bd0', d);
    const dir = st.dpadPointer ? dpadDir(st.dpadPointer.dx, st.dpadPointer.dy, pad.r) : null;
    const arrows: Array<[string, number, number, string]> = [
      ['N', 0, -1, '↑'], ['E', 1, 0, '→'], ['S', 0, 1, '↓'], ['W', -1, 0, '←'],
    ];
    for (const [k, vx, vy, glyph] of arrows) {
      const lit = dir !== null && dir.includes(k);
      const px = (pad.cx + vx * pad.r * 0.62) * d;
      const py = (pad.cy + vy * pad.r * 0.62) * d;
      if (lit) circle(ctx, px, py, pad.r * 0.3 * d, '#f2c230', null, d);
      label(ctx, glyph, px, py, pad.r * 0.42 * d, lit ? '#101018' : '#c8d0ff', d, 'big');
    }
    circle(ctx, pad.cx * d, pad.cy * d, pad.deadR * d, 'rgba(10,12,30,0.8)', '#8f9bd0', d);
  }

  for (const b of geom.buttons) {
    ctx.globalAlpha = overlapsPicture(b.cx, b.cy, b.r) ? 0.55 : 1;
    const down = st.isDown(b.action);
    circle(ctx, b.cx * d, b.cy * d, b.r * d, down ? '#f2c230' : 'rgba(24,28,56,0.9)', down ? '#fff' : '#8f9bd0', d);
    label(ctx, b.label, b.cx * d, b.cy * d, b.r * 1.5 * d, down ? '#101018' : '#e8ecff', d, 'small');
  }
  ctx.globalAlpha = 1;
}

function circle(
  ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string, stroke: string | null, dpr: number,
): void {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) { ctx.lineWidth = Math.max(1, Math.round(1.5 * dpr)); ctx.strokeStyle = stroke; ctx.stroke(); }
}

/** Bitmap label centred on (x, y), sized as large as an integer scale allows within maxW device px. */
function label(
  ctx: CanvasRenderingContext2D, str: string, x: number, y: number, maxW: number, colour: string, dpr: number,
  font: 'small' | 'big',
): void {
  const f = getFont(font);
  const w = lineWidth(f, str);
  const s = Math.max(1, Math.min(Math.floor(maxW / Math.max(1, w)), Math.round(dpr * 1.5)));
  const h = f.capHeight * s;
  drawText(ctx, str, x, y - h / 2, { font, colour, align: 'center', shadow: null, scale: s });
}
