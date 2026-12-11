/**
 * The overhead ground, drawn as a pannable picture.
 *
 * DESIGN. World space is metres in the ball frame's ground plane: the origin is the middle of the
 * pitch, +x is screen right, and +y (towards the striker's end) runs DOWN the screen, so the pitch
 * is a vertical strip. `boundary.square` is the x semi-axis and `boundary.straight` the y semi-axis.
 *
 * `drawGround` renders the rectangle of world space that starts at (originX, originY) metres and is
 * width x height px at `scale` px per metre. The same function draws a whole-ground picture or a
 * single tile; every random-looking texel is a hash of its absolute pixel, so tiles drawn separately
 * line up with a picture drawn whole. The returned anchor is the pixel of the world origin (it may
 * lie outside the image).
 *
 * ORIENTATION. By default +y runs down the screen. With `yUp` the WORLD mapping is flipped (not the
 * pixels): +y runs up the screen so the striker's end is at the top like the delivery view, and
 * `originY` is the world y of the TOP row (y decreases down the image). The landmark and the
 * sightscreens stay upright. `groundTile` is the LRU-cached form; this function is the primitive. Panning callers should use `groundTile`
 * (cached 128x128-style tiles): the whole-ground picture at 2 px/m is ~400x400 px and takes a few ms.
 */
import type { Ground, LandmarkId, PixelImage, Hex } from '../../core/types';
import { Paint, hash2, hashString, rgb, scaleImage } from '../draw';
import type { Rgb } from '../draw';
import { PALETTE, hexToRgb, mix } from '../palette';
import { landmarkOverhead } from '../world/landmarks';
import { FIELD_TUNING } from './tuning';

const G = FIELD_TUNING.ground;

export interface GroundRequest {
  ground: Ground;
  /** Pixels per metre. */
  scale: number;
  /** World position (metres) of the image's top-left corner. */
  originX: number;
  originY: number;
  width: number;
  height: number;
  /** +y runs up the screen (see ORIENTATION). Default false. */
  yUp?: boolean;
  /** Sightscreen colour: black for white-ball games, white for Tests. Default white. */
  sightscreen?: 'white' | 'black';
}

/** The world rectangle (metres) that holds the whole ground with its stands and a margin. */
export function groundExtent(g: Ground): { minX: number; maxX: number; minY: number; maxY: number } {
  const edge = G.ropeM + G.boardBandM + G.crowdBandM + G.marginM + 22; // 22 m leaves room for the landmark
  const rx = g.boundary.square + edge, ry = g.boundary.straight + edge;
  return { minX: -rx, maxX: rx, minY: -ry, maxY: ry };
}

const pitchColour = (g: Ground): Rgb => {
  switch (g.pitch) {
    case 'green': return mix(hexToRgb(g.grass), hexToRgb('#d8e080'), 0.5);
    case 'flat': return hexToRgb(PALETTE.pitch);
    case 'dusty': return hexToRgb('#d9c590');
    case 'cracked': return hexToRgb('#b8a06a');
  }
};

export function landmarkWorldPos(g: Ground): { x: number; y: number } {
  const off = G.ropeM + G.boardBandM + G.crowdBandM + 9;
  // Behind the striker, left of the sightscreen, where the delivery view shows it.
  const a = 2.2;
  return { x: (g.boundary.square + off) * Math.cos(a), y: (g.boundary.straight + off) * Math.sin(a) };
}

export function drawGround(req: GroundRequest): PixelImage {
  const { ground, scale, originX, originY, width, height } = req;
  const rx = ground.boundary.square, ry = ground.boundary.straight;
  const grass = hexToRgb(ground.grass);
  const grassLight = mix(grass, hexToRgb('#e8f0a0'), 0.1);
  const grassDark = mix(grass, hexToRgb(PALETTE.ink), 0.1);
  const pitchBase = pitchColour(ground);
  const pitchDark = mix(pitchBase, hexToRgb(PALETTE.ink), 0.16);
  const white = hexToRgb(PALETTE.white);
  const standDark = hexToRgb('#2c3142'), standMid = hexToRgb('#3b4050');
  const surround = hexToRgb('#1d2a24');
  const board0 = hexToRgb(ground.crowd.colours[0] ?? PALETTE.red), board1 = hexToRgb('#f6f5ee');
  const crowd = ground.crowd.colours.length ? ground.crowd.colours.map(rgb) : [hexToRgb(PALETTE.white)];
  const seed = hashString(ground.id) & 0xffff;
  const yUp = req.yUp === true;
  const p = new Paint(width, height, Math.round(-originX * scale), yUp ? Math.round(originY * scale) : Math.round(-originY * scale));
  const baseX = Math.round(originX * scale), baseY = Math.round(originY * scale);
  const lineHalf = Math.max(0.3, 0.55 / scale);
  const ropeHalf = Math.max(G.ropeM / 2, 0.6 / scale);
  const edge0 = ropeHalf, edge1 = edge0 + G.boardBandM, edge2 = edge1 + G.crowdBandM;
  const ss = req.sightscreen ?? 'white';
  const ssCol = ss === 'black' ? hexToRgb('#1a1c28') : hexToRgb('#f0efe6');
  const ssCap = ss === 'black' ? hexToRgb('#3b4050') : hexToRgb('#c9ced6');
  const pitchHalfLen = G.pitchLenM / 2;
  const stumpY = pitchHalfLen;
  const cell = scale >= 2 ? 2 : 1;
  const R30 = G.circleRadiusM;

  for (let py = 0; py < height; py++) {
    const wy = yUp ? originY - (py + 0.5) / scale : originY + (py + 0.5) / scale;
    const ay = yUp ? baseY - py : baseY + py;
    for (let px = 0; px < width; px++) {
      const wx = originX + (px + 0.5) / scale;
      const ax = baseX + px;
      const nx = wx / rx, ny = wy / ry;
      const r = Math.hypot(nx, ny);
      const gr = r > 1e-6 ? Math.hypot(wx / (rx * rx), wy / (ry * ry)) / r : 1 / Math.min(rx, ry);
      const sd = (r - 1) / gr;
      let c: Rgb;
      if (sd < -edge0) {
        // ── the field of play ──
        const stripe = Math.floor((wx + 1000) / G.stripeM) & 1;
        c = stripe ? grassLight : grass;
        if (scale >= 1.5 && hash2(ax, ay, seed) < 0.07) c = grassDark;
        const dd = Math.hypot(wx, wy);
        // 30-yard circle, dashed
        if (Math.abs(dd - R30) < lineHalf) {
          const arc = Math.atan2(wy, wx) * R30;
          if ((((arc % (2 * G.dashM)) + 2 * G.dashM) % (2 * G.dashM)) < G.dashM) c = mix(c, white, 0.6);
        }
        // the pitch strip and its creases
        const awx = Math.abs(wx), awy = Math.abs(wy);
        if (awx < G.pitchWidM / 2 && awy < pitchHalfLen + 1.1) {
          c = pitchBase;
          const h = hash2(ax, ay, seed + 3);
          if (ground.pitch === 'green') { if (h < 0.18) c = mix(c, grass, 0.4); }
          else if (ground.pitch === 'dusty') { if (h < 0.2) c = pitchDark; else if (h > 0.93) c = mix(c, white, 0.35); }
          else if (ground.pitch === 'cracked') {
            if (hash2(ax >> 2, ay, seed + 9) < 0.11 || hash2(ax, ay >> 2, seed + 11) < 0.07) c = mix(pitchBase, hexToRgb(PALETTE.ink), 0.45);
            else if (h < 0.15) c = pitchDark;
          } else if (h < 0.08) c = pitchDark;
          // worn patches at the bowlers' and batters' ends
          if ((ground.pitch === 'dusty' || ground.pitch === 'cracked') && awy > 5.5 && awy < 9.4 && h < 0.35) c = mix(c, pitchDark, 0.6);
          const bowl = Math.abs(awy - stumpY) < lineHalf && awx < 1.32;
          const pop = Math.abs(awy - (stumpY - G.creaseFromStumpsM)) < lineHalf && awx < G.creaseHalfM;
          const ret = Math.abs(awx - 1.32) < lineHalf * 0.9 && awy > stumpY - G.creaseFromStumpsM && awy < stumpY + 0.2;
          if (bowl || pop || ret) c = white;
          if (scale >= 1.5 && Math.abs(awy - stumpY) < 0.45 / Math.min(scale, 3) + 0.2 && awx < 0.16 + 0.3 / scale) c = hexToRgb(PALETTE.stumpWood);
        }
      } else if (sd <= edge0) {
        c = white; // the rope
      } else if (sd <= edge1) {
        const ang = Math.atan2(wy / ry, wx / rx);
        c = Math.floor(ang * Math.min(rx, ry) / 3) & 1 ? board0 : board1;
        if (sd > edge1 - 0.25) c = standDark;
      } else if (sd <= edge2) {
        // stands: terraces with spectators on a lattice
        const rowN = Math.floor((sd - edge1) / 1.4);
        c = rowN & 1 ? standMid : standDark;
        const sx = Math.floor(ax / cell), sy = Math.floor(ay / cell);
        const hh = hash2(sx, sy, seed + 5);
        const onLattice = cell === 1 ? ((ax + ay) & 1) === 0 : true;
        if (onLattice && hh < ground.crowd.density) {
          const col = crowd[Math.floor(hash2(sx, sy, seed + 7) * crowd.length) % crowd.length]!;
          const top = cell === 1 || (ay % cell) === 0;
          c = top ? col : mix(col, hexToRgb(PALETTE.ink), 0.3);
          if (cell === 2 && (ax & 1) === 1 && hash2(sx, sy, seed + 13) < 0.5) c = rowN & 1 ? standMid : standDark;
        }
      } else {
        c = surround;
        if (sd < edge2 + 0.6) c = mix(surround, standMid, 0.6); // the back wall
      }
      // sightscreens sit just outside the rope at each end, on a cleared stretch of the stand
      const awy2 = Math.abs(wy) - ry;
      if (Math.abs(wx) < G.sightscreen.widthM / 2 + 1.4 && awy2 > 0.15 && awy2 < G.sightscreen.gapM + G.sightscreen.depthM + 2.6 && sd > edge0) {
        c = standDark;
        if (Math.abs(wx) < G.sightscreen.widthM / 2 && awy2 > G.sightscreen.gapM && awy2 < G.sightscreen.gapM + G.sightscreen.depthM) {
          c = awy2 < G.sightscreen.gapM + 0.45 * G.sightscreen.depthM ? ssCol : ssCap;
        }
      }
      const i = (py * width + px) * 4, d = p.img.data;
      d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = 255;
    }
  }

  // the landmark, outside the stands
  const k = Math.max(1, Math.round(scale / 2));
  const lm = scaleImage(landmarkOverhead(ground.landmark as LandmarkId), k);
  const lw = landmarkWorldPos(ground);
  p.blit(lm, Math.round((lw.x - originX) * scale) - lm.anchorX, Math.round((yUp ? originY - lw.y : lw.y - originY) * scale) - lm.anchorY);
  return p.img;
}

export const ropeColour: Hex = PALETTE.white;

// ── cached tiles ──
export interface GroundTileRequest {
  ground: Ground;
  scale: number;
  /** Tile column and row in the global pixel grid whose origin is the world origin (the middle of the pitch). Rows go down the screen. */
  tileX: number;
  tileY: number;
  /** Tile edge in px, e.g. 128. */
  tileSize: number;
  yUp?: boolean;
  sightscreen?: 'white' | 'black';
}

const TILE_BUDGET = 48 * 1024 * 1024;
const tiles = new Map<string, PixelImage>();
let tileBytes = 0;
export const groundTileStats = { hits: 0, misses: 0 };

export function clearGroundTiles(): void { tiles.clear(); tileBytes = 0; groundTileStats.hits = 0; groundTileStats.misses = 0; }

/** One square tile of the ground, LRU-cached (about 48 MB). Treat the result as read-only. */
export function groundTile(req: GroundTileRequest): PixelImage {
  const g = req.ground;
  const key = [g.id, g.boundary.square, g.boundary.straight, g.pitch, g.grass, g.crowd.density, g.crowd.colours.join(''), g.landmark, req.scale, req.tileX, req.tileY, req.tileSize, req.yUp ? 1 : 0, req.sightscreen ?? 'white'].join('|');
  const hit = tiles.get(key);
  if (hit) { groundTileStats.hits++; tiles.delete(key); tiles.set(key, hit); return hit; }
  groundTileStats.misses++;
  const n = req.tileSize;
  const im = drawGround({
    ground: g, scale: req.scale, width: n, height: n,
    originX: (req.tileX * n) / req.scale,
    originY: ((req.yUp ? -req.tileY : req.tileY) * n) / req.scale,
    yUp: req.yUp, sightscreen: req.sightscreen,
  });
  while (tileBytes + im.data.length > TILE_BUDGET && tiles.size > 0) {
    const first = tiles.keys().next().value as string;
    tileBytes -= tiles.get(first)!.data.length;
    tiles.delete(first);
  }
  tiles.set(key, im); tileBytes += im.data.length;
  return im;
}
