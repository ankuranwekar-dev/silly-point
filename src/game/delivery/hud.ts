/** Broadcast graphics drawn over the delivery view: speed gun, captions, meter, cards, prompts. */
import { PALETTE } from '../../art';
import { SCREEN_H, SCREEN_W } from '../../core';
import type { Renderer } from '../../engine';
import type { BallReport } from './outcome';
import { GRADE_LABEL, timingText } from './outcome';

export function wrapText(r: Renderer, text: string, maxWidth: number): string[] {
  const words = text.split(' ');
  const lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const next = cur ? `${cur} ${w}` : w;
    if (cur && r.measure(next).width > maxWidth) { lines.push(cur); cur = w; } else cur = next;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** A translucent navy bar with a bright left edge: the basic building block of the graphics. */
export function bar(r: Renderer, x: number, y: number, w: number, h: number, accent: string = PALETTE.uiAccent, alpha = 0.82): void {
  r.withAlpha(alpha, () => r.rect(x, y, w, h, PALETTE.uiBg));
  r.rect(x, y, 2, h, accent);
  r.rect(x + 2, y + h - 1, w - 2, 1, PALETTE.uiShadow);
}

export function drawSpeedGun(r: Renderer, kph: number, show: number): void {
  // Slides in from the right edge: show runs 0..1.
  const w = 62;
  const x = Math.round(SCREEN_W - w * Math.min(1, show * 4) - 2);
  const y = 4;
  bar(r, x, y, w + 2, 24, PALETTE.red);
  r.text('SPEED GUN', x + 6, y + 3, { colour: PALETTE.uiDim });
  r.text(`${Math.round(kph)}`, x + 6, y + 12, { font: 'score', colour: PALETTE.uiAccent, shadow: true });
  r.text('km/h', x + 40, y + 15, { colour: PALETTE.uiText });
}

export function drawLastBall(r: Renderer, caption: string, timing: string, x = 4, y = 4): void {
  const text = caption.length > 0 ? caption : 'none yet';
  const tw = r.measure('LAST BALL').width;
  // Label, gap, caption and padding, but always clear of the speed gun on the right.
  const w = Math.min(290, Math.max(120, 6 + tw + 5 + r.measure(text).width + 6));
  bar(r, x, y, w, timing ? 22 : 14, PALETTE.teal);
  r.text(`LAST BALL`, x + 6, y + 3, { colour: PALETTE.uiDim });
  r.text(text, x + 6 + tw + 5, y + 3, { colour: PALETTE.uiText });
  if (timing) r.text(timing, x + 6, y + 12, { colour: PALETTE.uiAccent });
}

/** Commentary caption: two rows at the foot of the picture. */
export function drawCommentary(r: Renderer, who: string, text: string, alpha = 1): void {
  const lines = wrapText(r, text, 312).slice(0, 2);
  const h = 12 + lines.length * 9 + 2;
  const y = SCREEN_H - h - 18;
  r.withAlpha(alpha, () => {
    bar(r, 18, y, 348, h, PALETTE.orange);
    r.text(who, 24, y + 3, { colour: PALETTE.orange });
    lines.forEach((l, i) => r.text(l, 24, y + 12 + i * 9, { colour: PALETTE.uiText }));
  });
}

export function drawPrompt(r: Renderer, text: string, colour: string = PALETTE.uiText): void {
  const w = Math.min(SCREEN_W - 8, r.measure(text).width + 14);
  const x = Math.round((SCREEN_W - w) / 2);
  const y = SCREEN_H - 14;
  r.withAlpha(0.78, () => r.rect(x, y, w, 12, PALETTE.uiShadow));
  r.text(text, SCREEN_W / 2, y + 3, { align: 'center', colour });
}

export interface MeterView {
  /** Needle position -1..+1. */
  needle: number;
  /** Half width of the sweet zone, in meter units. */
  sweet: number;
  /** Where the player tapped, if they have. */
  tapped: number | null;
  /** Dim the whole meter (waiting to start). */
  active: boolean;
}

export function drawMeter(r: Renderer, m: MeterView): void {
  const w = 168;
  const x = Math.round((SCREEN_W - w) / 2);
  // Up on the crowd, clear of the bowler who fills the foot of the picture while the needle runs.
  const y = 44;
  r.withAlpha(m.active ? 0.9 : 0.5, () => {
    r.rect(x - 4, y - 11, w + 8, 24, PALETTE.uiBg, PALETTE.uiBar);
    r.rect(x, y, w, 7, PALETTE.charcoal, PALETTE.ink);
    // Zones from the edges in: too early / too late are red-ish, the sweet zone is green.
    const cx = x + w / 2;
    const half = (w / 2) * m.sweet;
    r.rect(Math.round(cx - half), y + 1, Math.round(half * 2), 5, PALETTE.uiGood);
    r.rect(Math.round(cx - 0.5), y - 2, 1, 11, PALETTE.white);
    r.text('EARLY', x, y - 9, { colour: PALETTE.uiDim });
    r.text('LATE', x + w, y - 9, { align: 'right', colour: PALETTE.uiDim });
    r.text('FOOT LANDS', cx, y - 9, { align: 'center', colour: PALETTE.uiText });
    const nx = Math.round(x + ((Math.max(-1, Math.min(1, m.needle)) + 1) / 2) * w);
    r.rect(nx - 1, y - 3, 3, 13, PALETTE.yellow, PALETTE.ink);
    if (m.tapped !== null) {
      const tx = Math.round(x + ((m.tapped + 1) / 2) * w);
      r.rect(tx - 1, y + 9, 3, 3, Math.abs(m.tapped) <= m.sweet ? PALETTE.uiGood : PALETTE.uiBad);
    }
  });
}

export function drawTimingStrip(r: Renderer, ms: number, goodMs: number, perfectMs: number, x: number, y: number): void {
  const w = 120;
  const span = goodMs * 2.2;
  const cx = x + w / 2;
  r.rect(x, y, w, 6, PALETTE.charcoal, PALETTE.ink);
  const gw = (goodMs / span) * w;
  const pw = (perfectMs / span) * w;
  r.rect(Math.round(cx - gw), y + 1, Math.round(gw * 2), 4, '#3d6b3a');
  r.rect(Math.round(cx - pw), y + 1, Math.round(pw * 2), 4, PALETTE.uiGood);
  const px = Math.max(x + 1, Math.min(x + w - 2, Math.round(cx + (ms / span) * w)));
  r.rect(px - 1, y - 2, 3, 10, PALETTE.yellow, PALETTE.ink);
  r.text('EARLY', x, y + 9, { colour: PALETTE.uiDim });
  r.text('LATE', x + w, y + 9, { align: 'right', colour: PALETTE.uiDim });
}

/** The simple result card the delivery view cuts to when a ball is hit into the field. */
export function drawResultCard(r: Renderer, rep: BallReport, t: number, goodMs: number, perfectMs: number): void {
  const out = rep.wicket !== null;
  const accent = out ? PALETTE.red : rep.boundary ? PALETTE.yellow : PALETTE.teal;
  r.rect(0, 0, SCREEN_W, SCREEN_H, PALETTE.uiBg);
  // Diagonal stripes sliding past, for the TV-graphic feel.
  r.withAlpha(0.18, () => {
    for (let i = -4; i < 14; i++) {
      const x = Math.round(i * 40 + ((t * 40) % 40));
      for (let k = 0; k < 20; k++) r.rect(x + k * 2, k * 11, 14, 11, PALETTE.uiBar);
    }
  });
  const slide = Math.min(1, t * 5);
  const bx = Math.round(-SCREEN_W + SCREEN_W * slide);
  r.rect(bx, 62, SCREEN_W, 64, PALETTE.uiBar);
  r.rect(bx, 62, SCREEN_W, 3, accent);
  r.rect(bx, 123, SCREEN_W, 3, accent);
  r.text(rep.headline, SCREEN_W / 2 + bx, 72, { font: 'big', align: 'center', colour: accent, shadow: true });
  if (rep.detail) r.text(rep.detail, SCREEN_W / 2 + bx, 96, { align: 'center', colour: PALETTE.uiText, shadow: true });
  if (rep.grade) {
    r.text(GRADE_LABEL[rep.grade], SCREEN_W / 2 + bx, 108, { align: 'center', colour: PALETTE.uiAccent, shadow: true });
  }
  if (rep.timingMs !== null && slide >= 1) {
    r.text(timingText(rep.timingMs).toUpperCase(), SCREEN_W / 2, 140, { align: 'center', colour: PALETTE.uiText, shadow: true });
    drawTimingStrip(r, rep.timingMs, goodMs, perfectMs, SCREEN_W / 2 - 60, 154);
  }
  r.text(`${Math.round(rep.speedKph)} km/h`, SCREEN_W / 2, 186, { align: 'center', colour: PALETTE.uiDim });
}

export function drawCornerStamp(r: Renderer, text: string): void {
  r.text(text, SCREEN_W - 3, SCREEN_H - 9, { align: 'right', colour: PALETTE.uiDim });
}
