/**
 * The delivery-view backdrop: everything behind the batter in the 384x216 picture. From the top:
 * a dithered sky (weather and light), the ground's landmark on the horizon, the far stand with its
 * crowd, the sightscreen, a row of ad boards, and the first strip of outfield. The pitch and the
 * players are drawn on top by the delivery scene.
 */
import type { Ground, Hex, Light, PixelImage, Weather } from '../../core/types';
import { Paint, bayer, ditherStops, hash2, hashString, rgb, tintImage } from '../draw';
import type { Rgb } from '../draw';
import { microText, microWidth } from '../microfont';
import { PALETTE, hexToRgb, mix } from '../palette';
import { landmarkBackdrop } from './landmarks';

export type BackdropLight = Light | 'dusk';
/** Structurally the same as the data module's Sponsor, so callers pass SPONSORS straight in. */
export interface BackdropSponsor { text: string; colours: readonly [Hex, Hex] | readonly Hex[] }

export interface BackdropRequest {
  ground: Ground;
  /** Default 384. */
  width: number;
  /** Default 216. */
  height: number;
  weather: Weather;
  light: BackdropLight;
  sponsors: readonly BackdropSponsor[];
  /** Black for white-ball games, white for Tests. Default white. */
  sightscreen?: 'white' | 'black';
}

const SKY: Record<string, readonly string[]> = {
  'sunny/day': ['#2f6fcf', '#4a88dc', '#6aa4e6', '#8fc0ee', '#b8dcf4'],
  'overcast/day': ['#7e8794', '#939ca8', '#aab2bc', '#c2c8d0', '#d8dce0'],
  'humid/day': ['#7aa6c0', '#98bccb', '#b8d0c4', '#d8dcb4', '#ece4b8'],
  dusk: ['#2a2a6a', '#5a3a86', '#a8486e', '#e07850', '#ffb468'],
  floodlights: ['#04071a', '#0a1236', '#101c4a', '#1a2a60', '#2a3a78'],
};

function skyKey(w: Weather, l: BackdropLight): string {
  if (l === 'floodlights') return 'floodlights';
  if (l === 'dusk') return 'dusk';
  return `${w}/day`;
}

function cloud(p: Paint, x: number, y: number, w: number, h: number, top: Rgb, bottom: Rgb, seed: number): void {
  const n = Math.max(3, Math.round(w / 10));
  for (let i = 0; i < n; i++) {
    const cx = x + (i + 0.5) * (w / n), r = h * (0.35 + 0.4 * hash2(i, seed, 9));
    const cy = y + h * 0.55 - r * 0.5 * hash2(i, seed, 10);
    p.ellipse(cx, cy, w / n * 0.8, r, (_px, py) => (py < cy - r * 0.15 ? top : py < cy + r * 0.45 ? mix(top, bottom, 0.5) : bottom));
  }
  p.rect(Math.round(x), Math.round(y + h * 0.8), Math.round(w), Math.max(1, Math.round(h * 0.2)), bottom);
}

export function deliveryBackdrop(req: BackdropRequest): PixelImage {
  const { ground, width: W, height: H } = req;
  const night = req.light === 'floodlights', dusk = req.light === 'dusk';
  const seed = hashString(ground.id) & 0xffff;
  const p = new Paint(W, H, Math.floor(W / 2), H - 1);
  const boardH = 10;
  const hB = Math.round(H * 0.4);               // the foot of the ad boards = the start of the outfield
  const standBottom = hB - boardH;
  const standTop = standBottom - Math.round(H * 0.14);
  const stops = SKY[skyKey(req.weather, req.light)]!.map(rgb);
  const horizon = hB;

  // ── sky ──
  for (let y = 0; y < horizon; y++) for (let x = 0; x < W; x++) p.set(x, y, ditherStops(stops, y / horizon, x, y));
  if (night) {
    for (let i = 0; i < 70; i++) {
      const x = Math.floor(hash2(i, 1, seed) * W), y = Math.floor(hash2(i, 2, seed) * standTop);
      p.set(x, y, hash2(i, 3, seed) < 0.3 ? rgb('#c8d8ff') : rgb('#7e90c8'));
    }
  } else if (dusk) {
    const sx = Math.round(W * 0.3), sy = standTop + 4;
    p.ellipse(sx, sy, 24, 24, (x, y) => (bayer(x, y) < 0.35 ? rgb('#f08850') : rgb('#e07850')), 255);
    p.ellipse(sx, sy, 11, 11, (x, y) => (Math.hypot(x - sx, y - sy) > 8 ? rgb('#ffd890') : rgb('#fff0b8')));
    for (let i = 0; i < 4; i++) p.rect(Math.round(W * 0.12 + i * 24), standTop - 16 + i * 4, 70, 2, mix(rgb('#a8486e'), rgb('#ffb468'), i / 4), 200);
  } else if (req.weather === 'sunny') {
    const sx = Math.round(W * 0.8), sy = Math.round(H * 0.1);
    p.ellipse(sx, sy, 15, 15, (x, y) => (bayer(x, y) < 0.3 && Math.hypot(x - sx, y - sy) > 9 ? rgb('#d8ecfa') : ditherStops(stops, y / horizon, x, y)));
    p.ellipse(sx, sy, 6, 6, rgb('#fff8d0'));
    for (let i = 0; i < 3; i++) cloud(p, 40 + i * 120 + hash2(i, 5, seed) * 30, 8 + i * 9, 34 + hash2(i, 6, seed) * 20, 9, rgb('#ffffff'), rgb('#c4d8ee'), i);
  } else if (req.weather === 'overcast') {
    for (let i = 0; i < 5; i++) cloud(p, -20 + i * 90, 4 + (i & 1) * 12, 130, 18, rgb('#c6ccd4'), rgb('#7e8794'), i + 3);
    for (let i = 0; i < 4; i++) cloud(p, i * 100, 30, 120, 14, rgb('#aab2bc'), rgb('#8a93a0'), i + 9);
  } else {
    const sx = Math.round(W * 0.7), sy = Math.round(H * 0.17);
    p.ellipse(sx, sy, 18, 18, (x, y) => (bayer(x, y) < 0.4 ? rgb('#f4e8b8') : ditherStops(stops, y / horizon, x, y)));
    p.ellipse(sx, sy, 7, 7, rgb('#fff2c0'));
    for (let i = 0; i < 3; i++) cloud(p, 10 + i * 130, 10 + i * 6, 90, 28, rgb('#f2efe4'), rgb('#9aa6a8'), i + 20);
  }

  // ── the landmark ──
  const lm = landmarkBackdrop(ground.landmark);
  const wide = ['hills', 'mountains', 'treeLine', 'grassBank', 'harbourCranes', 'oldPavilion', 'floodlightPylons'].includes(ground.landmark);
  const lx = Math.round(wide ? W / 2 : W * (hash2(seed, 1, 1) < 0.5 ? 0.24 : 0.76));
  const BASE: Partial<Record<string, number>> = {
    hills: standTop + 16, treeLine: standTop + 14, grassBank: standTop + 8, oldPavilion: standTop + 20, mountains: hB - 6,
  };
  const lyBase = BASE[ground.landmark] ?? hB - 2;
  p.blit(lm, lx - lm.anchorX, lyBase - lm.anchorY);

  // ── the far stand and its crowd ──
  const standA = rgb('#3b4050'), standB = rgb('#2c3142');
  for (let y = standTop; y < standBottom; y++) for (let x = 0; x < W; x++) {
    const row = Math.floor((y - standTop) / 4);
    p.set(x, y, y === standTop ? rgb('#8d97a6') : (row & 1) ? standA : standB);
  }
  p.rect(0, standTop - 1, W, 1, rgb('#232a45'));
  const crowd = ground.crowd.colours.length ? ground.crowd.colours.map(rgb) : [rgb(PALETTE.white)];
  const skins = [PALETTE.skin0, PALETTE.skin1, PALETTE.skin2, PALETTE.skin3, PALETTE.skin4, PALETTE.skin5].map(rgb);
  for (let r = 0; r < Math.ceil((standBottom - standTop) / 4); r++) {
    const y = standTop + 2 + r * 4;
    for (let x = (r & 1) * 2; x < W; x += 4) {
      if (hash2(x, r, seed) > ground.crowd.density) continue;
      const col = crowd[Math.floor(hash2(x, r, seed + 1) * crowd.length) % crowd.length]!;
      const sk = skins[Math.floor(hash2(x, r, seed + 2) * 6) % 6]!;
      p.rect(x, y + 1, 3, 3, col);
      p.rect(x, y + 3, 3, 1, mix(col, rgb(PALETTE.ink), 0.3));
      p.rect(x + 1, y - 1, 2, 2, sk);
      if (hash2(x, r, seed + 3) < 0.5) p.rect(x + 1, y - 1, 2, 1, hexToRgb(PALETTE.hairDarkBrown));
    }
  }
  if (night) for (let i = 0; i < 26; i++) p.set(hash2(i, 7, seed) * W, standTop + 2 + hash2(i, 8, seed) * (standBottom - standTop - 3), rgb('#ffffff'));

  // ── sightscreen ──
  const sw = Math.round(W * 0.27), sx = Math.round(W / 2 - sw / 2);
  const black = req.sightscreen === 'black';
  const ssCol = black ? rgb('#1a1c28') : rgb('#f0efe6'), ssShade = black ? rgb('#0c0d16') : rgb('#c9ced6'), ssLite = black ? rgb('#3b4050') : rgb('#ffffff');
  const sTop = standTop + 2;
  p.rect(sx, sTop, sw, standBottom - sTop, ssCol);
  p.rect(sx, sTop, sw, 1, ssLite); p.rect(sx, sTop, 1, standBottom - sTop, ssLite);
  p.rect(sx + sw - 1, sTop, 1, standBottom - sTop, ssShade); p.rect(sx, standBottom - 2, sw, 2, ssShade);
  for (let x = sx + 12; x < sx + sw - 4; x += 14) p.rect(x, sTop + 1, 1, standBottom - sTop - 3, ssShade);
  p.rect(sx - 2, sTop - 1, sw + 4, 2, rgb('#5d6676'));
  p.rect(sx - 2, sTop + 1, 2, hB - sTop - 1, rgb('#5d6676')); p.rect(sx + sw, sTop + 1, 2, hB - sTop - 1, rgb('#5d6676'));

  // ── light and weather over everything so far ──
  if (night) tintImage(p.img, rgb('#0a1030'), 0.5);
  else if (dusk) tintImage(p.img, rgb('#d8607a'), 0.2);
  else if (req.weather === 'overcast') tintImage(p.img, rgb('#98a0aa'), 0.16);
  else if (req.weather === 'humid') tintImage(p.img, rgb('#e4dca8'), 0.14);
  // ── floodlight heads, drawn after the tint so they glow ──
  if (night) {
    const lamp = (cx: number, cy: number): void => {
      p.ellipse(cx, cy, 14, 10, (x, y) => (bayer(x, y) < 0.25 ? rgb('#fff6c0') : rgb('#1a2a60')), 90);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 4; c++) p.rect(cx - 8 + c * 4, cy - 5 + r * 4, 3, 3, rgb('#fffbe0'));
    };
    if (ground.landmark === 'floodlightPylons') { lamp(lx - 48, lyBase - 75 + 13); lamp(lx + 48, lyBase - 75 + 13); }
    else { lamp(16, 14); lamp(W - 16, 14); }
  }

  // ── ad boards ──
  const spons = req.sponsors.length ? req.sponsors : [{ text: ground.name.toUpperCase().slice(0, 12), colours: ['#1e2f66', '#f6f5ee'] as const }];
  const lit = night ? 1.0 : 0.0;
  let bx = -6, si = seed % spons.length;
  while (bx < W) {
    const sp = spons[si % spons.length]!;
    const bw = microWidth(sp.text) + 10;
    const c0 = rgb(sp.colours[0] ?? '#1e2f66'), c1 = rgb(sp.colours[1] ?? '#ffffff');
    const bg = night ? mix(c0, rgb('#ffffff'), 0.08) : c0;
    p.rect(bx, standBottom, bw - 1, boardH, bg);
    p.rect(bx, standBottom, bw - 1, 1, mix(bg, rgb('#ffffff'), 0.35)); p.rect(bx, standBottom + boardH - 2, bw - 1, 2, mix(bg, rgb(PALETTE.ink), 0.3 - lit * 0.1));
    microText(p, sp.text, bx + 5, standBottom + 2, c1);
    p.rect(bx + bw - 1, standBottom, 1, boardH, rgb('#14121f'));
    bx += bw; si++;
  }

  // ── outfield strip ──
  const g = hexToRgb(ground.grass);
  const gl = mix(g, rgb('#e8f0a0'), 0.1);
  const gdim = night ? mix(g, rgb('#0a1030'), 0.12) : dusk ? mix(g, rgb('#d8607a'), 0.12) : g;
  for (let y = hB; y < H; y++) for (let x = 0; x < W; x++) {
    const yy = y - hB;
    const band = Math.floor(Math.sqrt(yy) * 1.4) & 1;
    let c = band ? mix(gl, gdim, night || dusk ? 0.12 : 0) : gdim;
    if (yy < 3) c = mix(c, rgb(PALETTE.ink), 0.25);
    p.set(x, y, c);
  }
  return p.img;
}
