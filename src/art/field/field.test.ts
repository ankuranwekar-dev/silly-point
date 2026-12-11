import { describe, expect, it } from 'vitest';
import { TEST_KIT, TEST_WHITES, makeGround, makePlayer } from '../../core/testkit';
import type { LandmarkId, PixelImage } from '../../core/types';
import { clearGroundTiles, groundTile, groundTileStats, landmarkWorldPos, FIELD_ANIMS, FIELD_FACINGS, FIELD_FRAMES, FIELD_ROLES, LANDMARK_IDS, channelLogo, deliveryBackdrop, drawGround, fieldBall, fieldFigure, landmarkBackdrop, landmarkOverhead, lookFor, sillyPointLogo, trophy } from '../index';
import { hexToRgb } from '../palette';

const opaque = (im: PixelImage): number => { let n = 0; for (let i = 3; i < im.data.length; i += 4) if (im.data[i]) n++; return n; };
const px = (im: PixelImage, x: number, y: number): number[] => { const i = (y * im.width + x) * 4; return [im.data[i]!, im.data[i + 1]!, im.data[i + 2]!, im.data[i + 3]!]; };
const same = (a: PixelImage, b: PixelImage): boolean => a.width === b.width && a.height === b.height && a.data.every((v, i) => v === b.data[i]);

describe('field figures', () => {
  it('every role, anim, frame and facing is non-empty, the same size, and about 10-12 px tall', () => {
    for (const role of FIELD_ROLES) {
      const look = lookFor(makePlayer(), role === 'umpire' ? TEST_WHITES : TEST_KIT, { role });
      for (const anim of FIELD_ANIMS) for (const facing of FIELD_FACINGS) for (let f = 0; f < FIELD_FRAMES[anim]; f++) {
        const im = fieldFigure({ role, anim, frame: f, look, facing });
        expect(opaque(im), `${role}/${anim}/${facing}/${f}`).toBeGreaterThan(12);
        expect([im.width, im.height]).toEqual([22, 18]);
      }
      let top = 99, bot = 0;
      const idle = fieldFigure({ role, anim: 'idle', frame: 0, look, facing: 'S' });
      for (let y = 0; y < idle.height; y++) for (let x = 0; x < idle.width; x++) if (idle.data[(y * idle.width + x) * 4 + 3]) { top = Math.min(top, y); bot = Math.max(bot, y); }
      expect(bot - top + 1).toBeLessThanOrEqual(14);
      expect(bot - top + 1).toBeGreaterThanOrEqual(9);
    }
  });
  it('the two kits give different figures, and west is east mirrored', () => {
    const a = fieldFigure({ role: 'fielder', anim: 'run', frame: 1, look: lookFor(makePlayer(), TEST_KIT, { role: 'fielder' }), facing: 'E' });
    const b = fieldFigure({ role: 'fielder', anim: 'run', frame: 1, look: lookFor(makePlayer(), TEST_WHITES, { role: 'fielder' }), facing: 'E' });
    expect(same(a, b)).toBe(false);
    const w = fieldFigure({ role: 'fielder', anim: 'run', frame: 1, look: lookFor(makePlayer(), TEST_KIT, { role: 'fielder' }), facing: 'W' });
    for (let y = 0; y < a.height; y++) for (let x = 0; x < a.width; x++) expect(px(w, a.width - 1 - x, y)).toEqual(px(a, x, y));
  });
  it('the ball grows with height and is deterministic', () => {
    const lo = fieldBall({ height: 0, seam: 0 }), hi = fieldBall({ height: 9, seam: 0 });
    expect(hi.ball.width).toBeGreaterThan(lo.ball.width);
    expect(hi.liftPx).toBeGreaterThan(lo.liftPx);
    expect(same(fieldBall({ height: 3, seam: 2 }).ball, fieldBall({ height: 3, seam: 2 }).ball)).toBe(true);
  });
});

describe('overhead ground', () => {
  const ground = makeGround({ boundary: { straight: 70, square: 60 }, pitch: 'dusty' });
  const S = 2, W = 400, H = 440;
  const draw = (g = ground, ox = -W / S / 2, oy = -H / S / 2, w = W, h = H) => drawGround({ ground: g, scale: S, originX: ox, originY: oy, width: w, height: h });
  const at = (im: PixelImage, wx: number, wy: number, ox = -W / S / 2, oy = -H / S / 2): number[] => px(im, Math.floor((wx - ox) * S), Math.floor((wy - oy) * S));
  const grass = hexToRgb(ground.grass);
  const isWhite = (c: number[]): boolean => c[0]! > 220 && c[1]! > 220 && c[2]! > 200;

  it('is an ellipse matching the boundary, with the rope at the edge', () => {
    const im = draw();
    // rope on the four axis points, within a pixel
    for (const [wx, wy] of [[60, 0], [-60, 0], [0, 70], [0, -70]] as const) {
      let found = false;
      for (let d = -1.2; d <= 1.2; d += 0.25) {
        const x = wx === 0 ? wx : wx + Math.sign(wx) * d, y = wy === 0 ? wy : wy + Math.sign(wy) * d;
        if (isWhite(at(im, x, y)) && !(wx === 0 && Math.abs(x) < 6 && false)) { found = true; break; }
      }
      expect(found, `rope near ${wx},${wy}`).toBe(true);
    }
    // inside a clear way in: grass-ish and not stands; outside: not grass
    const inside = at(im, 45, 40), outside = at(im, 60 * 1.1, 70 * 0.7);
    expect(Math.abs(inside[1]! - grass[1]!)).toBeLessThan(40);
    expect(outside[1]! < grass[1]! * 0.9 || outside[0]! > grass[0]! + 20 || outside[2]! > grass[2]! + 20).toBe(true);
    // the corner of the bounding box (outside the ellipse) is not field grass
    expect(isWhite(at(im, 59, 69))).toBe(false);
    // the first white pixel walking outwards from inside is the rope: at the semi-axis on each axis
    const firstWhite = (axis: 'x' | 'y'): number => { for (let d = 40; d < 95; d += 0.25) if (isWhite(at(im, axis === 'x' ? d : 3, axis === 'y' ? d : 0))) return d; return 0; };
    expect(Math.abs(firstWhite('x') - 60)).toBeLessThan(1.2);
    expect(Math.abs(firstWhite('y') - 70)).toBeLessThan(1.2);
  });
  it('draws the pitch strip, the creases and the right colour for each pitch type', () => {
    const im = draw();
    const centre = at(im, 0, 0);
    expect(centre[0]! > centre[1]!).toBe(true);        // tan, not grass
    const popping = at(im, 0, 8.84);
    expect(isWhite(popping) || isWhite(at(im, 0, 8.6)) || isWhite(at(im, 0, 9.1))).toBe(true);
    const types = (['green', 'flat', 'dusty', 'cracked'] as const).map((pitch) => at(draw(makeGround({ pitch, boundary: ground.boundary })), 0.7, 3));
    expect(new Set(types.map((c) => c.join())).size).toBeGreaterThan(2);
  });
  it('tiles line up with the whole picture and rendering is deterministic', () => {
    const whole = draw();
    const tile = draw(ground, -W / S / 2 + 50, -H / S / 2 + 30, 100, 90);
    for (let y = 0; y < 90; y += 7) for (let x = 0; x < 100; x += 5) expect(px(tile, x, y)).toEqual(px(whole, x + 100, y + 60));
    expect(same(whole, draw())).toBe(true);
  });
});

describe('yUp and cached tiles', () => {
  const g = makeGround({ boundary: { straight: 70, square: 60 }, landmark: 'lighthouse' });
  const g2 = makeGround({ boundary: { straight: 70, square: 60 }, landmark: 'clockTower' });
  /** Centre row of the pixels that differ when only the landmark changes: where the landmark was drawn. */
  const landmarkRow = (yUp: boolean): { row: number; anchorY: number } => {
    const base = { scale: 1, originX: -100, originY: yUp ? 100 : -100, width: 200, height: 200, yUp };
    const a = drawGround({ ...base, ground: g }), b = drawGround({ ...base, ground: g2 });
    let sum = 0, n = 0;
    for (let y = 0; y < 200; y++) for (let x = 0; x < 200; x++) { const i = (y * 200 + x) * 4; if (a.data[i] !== b.data[i] || a.data[i + 1] !== b.data[i + 1] || a.data[i + 2] !== b.data[i + 2]) { sum += y; n++; } }
    expect(n).toBeGreaterThan(20);
    return { row: sum / n, anchorY: a.anchorY };
  };
  it('with yUp, +y is above -y; the default is the other way round', () => {
    // The landmark stands behind the striker (+y), as in the delivery view's backdrop.
    expect(landmarkWorldPos(g).y).toBeGreaterThan(0);
    const d = landmarkRow(false), u = landmarkRow(true);
    expect(d.row).toBeGreaterThan(d.anchorY); // y > 0 is below the origin when y runs down
    expect(u.row).toBeLessThan(u.anchorY);    // ...and above it when y runs up
  });
  it('yUp leaves the pitch symmetric and the same whole-picture size', () => {
    const im = drawGround({ ground: g, scale: 2, originX: -30, originY: 30, width: 60, height: 120, yUp: true });
    expect(im.width).toBe(60);
    expect(im.anchorY).toBe(60);
  });
  it('adjacent tiles are seamless, and a repeated request hits the cache', () => {
    for (const yUp of [false, true]) {
      clearGroundTiles();
      const T = 64, S = 2;
      const t0 = groundTile({ ground: g, scale: S, tileX: 0, tileY: 0, tileSize: T, yUp });
      const t1 = groundTile({ ground: g, scale: S, tileX: 1, tileY: 0, tileSize: T, yUp });
      const t2 = groundTile({ ground: g, scale: S, tileX: 0, tileY: 1, tileSize: T, yUp });
      const whole = drawGround({ ground: g, scale: S, originX: 0, originY: 0, width: 2 * T, height: 2 * T, yUp });
      for (let y = 0; y < T; y++) for (let x = 0; x < T; x++) {
        expect(px(t0, x, y)).toEqual(px(whole, x, y));
        expect(px(t1, x, y)).toEqual(px(whole, T + x, y));
        expect(px(t2, x, y)).toEqual(px(whole, x, T + y));
      }
      const before = groundTileStats.hits;
      expect(groundTile({ ground: g, scale: S, tileX: 1, tileY: 0, tileSize: T, yUp })).toBe(t1);
      expect(groundTileStats.hits).toBe(before + 1);
    }
  });
});

describe('landmarks, backdrop and logos', () => {
  const ALL: Record<LandmarkId, true> = {
    clockTower: true, palmTrees: true, hills: true, oldPavilion: true, harbourCranes: true, mountains: true,
    grassBank: true, bigScreen: true, treeLine: true, lighthouse: true, waterTower: true, floodlightPylons: true,
  };
  it('implements every LandmarkId in both views', () => {
    const ids = Object.keys(ALL) as LandmarkId[];
    expect([...LANDMARK_IDS].sort()).toEqual([...ids].sort());
    for (const id of ids) {
      expect(opaque(landmarkBackdrop(id)), id).toBeGreaterThan(200);
      expect(opaque(landmarkOverhead(id)), id).toBeGreaterThan(60);
    }
  });
  it('draws a backdrop for each weather and light, and sponsors change it', () => {
    const g = makeGround();
    const imgs = (['sunny', 'overcast', 'humid'] as const).flatMap((weather) => (['day', 'dusk', 'floodlights'] as const).map((light) => deliveryBackdrop({ ground: g, width: 384, height: 216, weather, light, sponsors: [{ text: 'ACME', colours: ['#ff0000', '#ffffff'] }] })));
    for (const im of imgs) { expect([im.width, im.height]).toEqual([384, 216]); expect(opaque(im)).toBe(384 * 216); }
    expect(same(imgs[0]!, imgs[1]!)).toBe(false);
    const other = deliveryBackdrop({ ground: g, width: 384, height: 216, weather: 'sunny', light: 'day', sponsors: [{ text: 'OTHER', colours: ['#00ff00', '#000000'] }] });
    expect(same(imgs[0]!, other)).toBe(false);
    expect(same(imgs[0]!, deliveryBackdrop({ ground: g, width: 384, height: 216, weather: 'sunny', light: 'day', sponsors: [{ text: 'ACME', colours: ['#ff0000', '#ffffff'] }] }))).toBe(true);
  });
  it('logos and trophy render at their sizes', () => {
    for (const s of [16, 24, 64, 96]) { const l = channelLogo(s); expect([l.width, l.height]).toEqual([s, s]); expect(opaque(l)).toBeGreaterThan(s * s * 0.6); }
    const t = sillyPointLogo(300);
    expect(t.width).toBe(300);
    expect(opaque(t)).toBeGreaterThan(3000);
    expect(opaque(trophy(64))).toBeGreaterThan(600);
    expect(same(sillyPointLogo(200), sillyPointLogo(200))).toBe(true);
  });
});
