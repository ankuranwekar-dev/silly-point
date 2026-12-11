/**
 * The fixed background of the delivery view: sky, stand and crowd, hoardings, sightscreen, the
 * mown outfield with its stripes, and the pitch with its creases. Ground items go through the
 * camera projection; the backdrop strip at the top is a flat picture, like the real thing seen
 * through a long lens.
 */
import { PALETTE, hexToRgb, prop, rgbToHex } from '../../art';
import type { Hex } from '../../core';
import { HALF_PITCH, PITCH_WIDTH, POPPING_CREASE, RETURN_CREASE_HALF, SCREEN_H, SCREEN_W } from '../../core';
import { SPONSORS } from '../../data';
import type { Renderer } from '../../engine';
import { groundYAtRow, project, scaleAt } from './camera';
import { BACKDROP } from './tuning';

export interface SceneryOptions {
  grass: Hex;
  crowdColours: readonly Hex[];
  /** Seconds, for the crowd's two-frame wave. */
  time: number;
  /** 0..1: how worked up the crowd is (wave rate). */
  excitement: number;
  floodlit: boolean;
  seed: number;
}

function shade(hex: string, amount: number): string {
  const c = hexToRgb(hex);
  const k = 1 - amount;
  return rgbToHex([c[0] * k, c[1] * k, c[2] * k]);
}

function drawBackdrop(r: Renderer, o: SceneryOptions): void {
  const top = BACKDROP.groundTop;
  const boardTop = top - BACKDROP.boardH;
  // Sky.
  const night = o.floodlit;
  r.rect(0, 0, SCREEN_W, boardTop, night ? '#141a3c' : PALETTE.sky);
  if (!night) r.rect(0, 0, SCREEN_W, 7, shade(PALETTE.sky, 0.1));
  r.rect(0, Math.round(boardTop * 0.45), SCREEN_W, Math.ceil(boardTop * 0.55), night ? '#1c2450' : PALETTE.skyLow);
  // Crowd tiles, bottom aligned on the boards.
  const rows = BACKDROP.crowdRows;
  const frame = Math.floor(o.time * (1.5 + 5 * o.excitement)) & 1;
  const tileW = 64;
  const crowdBottom = boardTop;
  for (let x = 0; x < SCREEN_W; x += tileW) {
    const tile = prop('crowd', { widthPx: tileW, rows, seed: o.seed + (x / tileW) * 7, frame, colours: o.crowdColours.length ? o.crowdColours : undefined });
    r.image(tile, x + (tileW >> 1), crowdBottom);
  }
  // Hoardings: sponsor boards side by side.
  const bw = 64;
  const count = Math.ceil(SCREEN_W / bw) + 1;
  for (let i = 0; i < count; i++) {
    const sp = SPONSORS[(i + (o.seed % SPONSORS.length)) % SPONSORS.length]!;
    const x0 = i * bw - 8;
    r.image(prop('adBoard', { widthPx: bw, heightPx: BACKDROP.boardH }), x0 + (bw >> 1), top);
    r.rect(x0 + 2, boardTop + 2, bw - 4, BACKDROP.boardH - 4, sp.colours[0]);
    r.text(sp.text, x0 + (bw >> 1), boardTop + 3, { align: 'center', colour: sp.colours[1] });
  }
  // Sightscreen, centred behind the bowler's arm line.
  r.image(prop('sightscreen', { widthPx: 78, colour: 'white' }), SCREEN_W / 2, boardTop + 1);
}

function drawGround(r: Renderer, grass: string): void {
  const top = BACKDROP.groundTop;
  const dark = shade(grass, BACKDROP.stripeDark);
  r.rect(0, top, SCREEN_W, SCREEN_H - top, grass);
  let runStart = -1;
  let runDark = false;
  const flush = (end: number): void => {
    if (runStart >= 0 && runDark) r.rect(0, runStart, SCREEN_W, end - runStart, dark);
  };
  for (let sy = top; sy < SCREEN_H; sy++) {
    const y = groundYAtRow(sy + 0.5);
    const isDark = y !== null && Math.floor((y + 200) / BACKDROP.stripeLen) % 2 === 0;
    if (runStart < 0 || isDark !== runDark) {
      flush(sy);
      runStart = sy;
      runDark = isDark;
    }
  }
  flush(SCREEN_H);
}

function drawPitch(r: Renderer): void {
  const half = PITCH_WIDTH / 2;
  const yLo = -HALF_PITCH - 1.1;
  const yHi = HALF_PITCH + 1.1;
  const rowHi = Math.ceil(project(0, yHi, 0).sy);
  const rowLo = Math.floor(project(0, yLo, 0).sy);
  for (let sy = Math.max(BACKDROP.groundTop, rowHi); sy <= Math.min(SCREEN_H - 1, rowLo); sy++) {
    const y = groundYAtRow(sy + 0.5);
    if (y === null || y < yLo || y > yHi) continue;
    const s = scaleAt(y);
    const x0 = Math.round(SCREEN_W / 2 - half * s);
    const x1 = Math.round(SCREEN_W / 2 + half * s);
    const worn = Math.abs(y) > HALF_PITCH - 2.4;
    const base = worn ? PALETTE.pitchDark : PALETTE.pitch;
    r.rect(x0, sy, x1 - x0, 1, base);
    // A lighter bowled-on strip down the middle and a dark edge each side keep the pitch from looking flat.
    const mid = Math.round(s * 0.55);
    if (!worn) r.rect(Math.round(SCREEN_W / 2 - mid), sy, mid * 2, 1, shade(PALETTE.pitch, -0.06));
    r.rect(x0, sy, 1, 1, shade(PALETTE.pitchDark, 0.1));
    r.rect(x1 - 1, sy, 1, 1, shade(PALETTE.pitchDark, 0.1));
  }
}

function worldLine(r: Renderer, x0: number, y0: number, x1: number, y1: number, colour: string): void {
  const a = project(x0, y0, 0);
  const b = project(x1, y1, 0);
  r.line(a.sx, a.sy, b.sx, b.sy, colour);
  // The near creases are big enough on screen to read as two pixels thick.
  if (Math.min(a.scale, b.scale) > 30) r.line(a.sx, a.sy + 1, b.sx, b.sy + 1, colour);
}

function drawCreases(r: Renderer): void {
  for (const sgn of [-1, 1]) {
    const endY = sgn * HALF_PITCH;
    const poppY = sgn * (HALF_PITCH - POPPING_CREASE);
    worldLine(r, -RETURN_CREASE_HALF, endY, RETURN_CREASE_HALF, endY, PALETTE.crease);
    worldLine(r, -1.9, poppY, 1.9, poppY, PALETTE.crease);
    for (const x of [-RETURN_CREASE_HALF, RETURN_CREASE_HALF]) {
      worldLine(r, x, endY + sgn * 0.7, x, poppY, PALETTE.crease);
    }
  }
}

export function drawScenery(r: Renderer, o: SceneryOptions): void {
  drawBackdrop(r, o);
  drawGround(r, o.grass);
  drawPitch(r);
  drawCreases(r);
}
