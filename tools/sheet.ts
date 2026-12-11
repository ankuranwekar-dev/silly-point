/**
 * Contact sheets for the art. Run: npm run sheet
 * Writes PNGs to tools/out/sheets/. Every animation is a row of frames; marker frames are
 * highlighted (yellow = contact, cyan = front-foot landing, magenta = release).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { encodePng } from './png';
import { ANIM_NAMES, FIELD_ANIMS, FIELD_FACINGS, FIELD_FRAMES, FIELD_ROLES, LANDMARK_IDS, PALETTE, animInfo, channelLogo, characterFrame, deliveryBackdrop, drawGround, fieldBall, fieldFigure, hexToRgb, landmarkBackdrop, landmarkOverhead, lookFor, prop, scaleImage, sillyPointLogo, trophy } from '../src/art';
import type { BackdropLight, FieldRole } from '../src/art';
import { GROUNDS, SPONSORS } from '../src/data';
import type { Weather } from '../src/core/types';
import type { CharacterLook, CharacterRole, BowlerType, AnimName } from '../src/art';
import type { Appearance, HairStyle, Kit, PixelImage, Player } from '../src/core/types';
import { TEST_KIT, TEST_WHITES, makePlayer } from '../src/core/testkit';

const OUT = 'tools/out/sheets';

export const KITS: Record<string, Kit> = {
  light: { shirt: '#e8c83a', shirtAlt: '#1f7a4a', trousers: '#e8c83a', trim: '#1f7a4a', cap: '#1f7a4a', helmet: '#1f7a4a', text: '#1f7a4a', pattern: 'diagonalSash' },
  dark: { shirt: '#1b2a5e', shirtAlt: '#c8323c', trousers: '#1b2a5e', trim: '#c8323c', cap: '#1b2a5e', helmet: '#1b2a5e', text: '#ffffff', pattern: 'chevrons' },
  whites: TEST_WHITES,
};
export const ALL_PATTERNS = ['plain', 'shoulderBands', 'diagonalSash', 'chevrons', 'pinstripes', 'sidePanels', 'splash', 'halves'] as const;

// ── a tiny 3x5 font for labels ──
const GLYPHS: Record<string, string> = {
  A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100',
  G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111',
  M: '101111111101101', N: '110101101101101', O: '010101101101010', P: '110101110100100', Q: '010101101111011', R: '110101110101101',
  S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101',
  Y: '101101010010010', Z: '111001010100111', '0': '111101101101111', '1': '010110010010111', '2': '110001010100111', '3': '110001010001110',
  '4': '101101111001001', '5': '111100110001110', '6': '011100111101111', '7': '111001010010010', '8': '111101111101111', '9': '111101111001110',
  '-': '000000111000000', ' ': '000000000000000', '/': '001001010100100', '.': '000000000000010',
};

class Canvas {
  data: Uint8ClampedArray;
  constructor(public width: number, public height: number, bg: string) {
    this.data = new Uint8ClampedArray(width * height * 4);
    const c = hexToRgb(bg);
    for (let i = 0; i < width * height; i++) { this.data[i * 4] = c[0]; this.data[i * 4 + 1] = c[1]; this.data[i * 4 + 2] = c[2]; this.data[i * 4 + 3] = 255; }
  }
  rect(x: number, y: number, w: number, h: number, hex: string): void {
    const c = hexToRgb(hex);
    for (let yy = Math.max(0, y); yy < Math.min(this.height, y + h); yy++) for (let xx = Math.max(0, x); xx < Math.min(this.width, x + w); xx++) {
      const i = (yy * this.width + xx) * 4; this.data[i] = c[0]; this.data[i + 1] = c[1]; this.data[i + 2] = c[2];
    }
  }
  blit(im: PixelImage, x: number, y: number): void {
    for (let yy = 0; yy < im.height; yy++) for (let xx = 0; xx < im.width; xx++) {
      const si = (yy * im.width + xx) * 4;
      const a = im.data[si + 3]!;
      if (!a) continue;
      const px = x + xx, py = y + yy;
      if (px < 0 || py < 0 || px >= this.width || py >= this.height) continue;
      const di = (py * this.width + px) * 4;
      const t = a / 255;
      for (let c = 0; c < 3; c++) this.data[di + c] = this.data[di + c]! * (1 - t) + im.data[si + c]! * t;
    }
  }
  text(s: string, x: number, y: number, hex: string, scale = 1): void {
    let cx = x;
    for (const ch of s.toUpperCase()) {
      const g = GLYPHS[ch] ?? GLYPHS[' ']!;
      for (let i = 0; i < 15; i++) if (g[i] === '1') this.rect(cx + (i % 3) * scale, y + Math.floor(i / 3) * scale, scale, scale, hex);
      cx += 4 * scale;
    }
  }
}

function player(app: Partial<Appearance> = {}): Player {
  const p = makePlayer();
  return { ...p, appearance: { ...p.appearance, ...app } };
}

const SIZES: Record<CharacterRole, [number, number]> = {
  batter: [44, 64], bowler: [64, 96], keeper: [36, 52], fielder: [36, 52], umpire: [80, 96],
};

export interface SheetSpec {
  role: CharacterRole;
  bowlerType?: BowlerType;
  anims?: readonly string[];
  size: number;
  kit: Kit;
  look?: CharacterLook;
  scale?: number;
  bg?: string;
}

export function renderSheet(spec: SheetSpec): Canvas {
  const anims = spec.anims ?? ANIM_NAMES[spec.role];
  const look = spec.look ?? lookFor(player(), spec.kit, { role: spec.role });
  const scale = spec.scale ?? 2;
  const probe = characterFrame({ role: spec.role, anim: anims[0] as AnimName, frame: 0, heightPx: spec.size, look, bowlerType: spec.bowlerType });
  const cw = probe.width + 2, ch = probe.height + 2;
  const labelH = 7;
  const maxFrames = Math.max(...anims.map((a) => animInfo(spec.role, a as AnimName, { bowlerType: spec.bowlerType }).frames));
  const W = maxFrames * cw + 2, H = anims.length * (ch + labelH) + 2;
  const cv = new Canvas(W, H, spec.bg ?? PALETTE.grass);
  anims.forEach((a, row) => {
    const info = animInfo(spec.role, a as AnimName, { bowlerType: spec.bowlerType });
    const y = 1 + row * (ch + labelH);
    cv.text(`${a} ${info.frames}F ${info.fps}FPS ${info.loop ? 'LOOP' : ''} ${info.view}`, 2, y + 1, PALETTE.white);
    for (let f = 0; f < info.frames; f++) {
      const x = 1 + f * cw;
      const marks: [number | undefined, string][] = [[info.markers.contact, PALETTE.yellow], [info.markers.land, '#30d0e0'], [info.markers.release, PALETTE.pink]];
      const mk = marks.find((m) => m[0] === f);
      cv.rect(x, y + labelH, cw - 1, ch - 1, mk ? mk[1] : f % 2 ? PALETTE.grassDark : PALETTE.grass);
      const im = characterFrame({ role: spec.role, anim: a as AnimName, frame: f, heightPx: spec.size, look, bowlerType: spec.bowlerType });
      cv.blit(im, x + 1, y + labelH + 1);
      // ground line at the anchor
      cv.rect(x + 1 + im.anchorX - 1, y + labelH + 1 + im.anchorY, 3, 1, PALETTE.white);
    }
  });
  return scaleCanvas(cv, scale);
}

function scaleCanvas(cv: Canvas, s: number): Canvas {
  if (s === 1) return cv;
  const o = new Canvas(cv.width * s, cv.height * s, '#000000');
  for (let y = 0; y < o.height; y++) for (let x = 0; x < o.width; x++) {
    const si = (Math.floor(y / s) * cv.width + Math.floor(x / s)) * 4, di = (y * o.width + x) * 4;
    o.data[di] = cv.data[si]!; o.data[di + 1] = cv.data[si + 1]!; o.data[di + 2] = cv.data[si + 2]!;
  }
  return o;
}

const HAIRS: HairStyle[] = ['shaved', 'short', 'crop', 'curly', 'wavy', 'long', 'mullet', 'receding', 'bald'];

/** A line-up of different people (skin, hair, build, face) in one pose. */
export function renderLineup(role: CharacterRole, anim: AnimName, size: number, kit: Kit, scale = 3, bowlerType?: BowlerType): Canvas {
  const people: Partial<Appearance>[] = [];
  for (let i = 0; i < 12; i++) {
    people.push({
      skin: (i % 6) as 0 | 1 | 2 | 3 | 4 | 5, hair: HAIRS[i % HAIRS.length]!, hairColour: (['black', 'darkBrown', 'brown', 'blond', 'ginger', 'grey'] as const)[(i * 5) % 6]!,
      facialHair: (['none', 'stubble', 'moustache', 'beard', 'goatee', 'none'] as const)[(i * 7) % 6]!,
      build: (['average', 'slim', 'stocky'] as const)[i % 3]!, height: (['average', 'tall', 'short'] as const)[(i + 1) % 3]!,
      battingHeadwear: i % 4 === 3 ? 'cap' : 'helmet', fieldingHeadwear: (['cap', 'sunhat', 'none'] as const)[i % 3]!,
    });
  }
  const ims = people.map((a) => characterFrame({ role, anim, frame: 0, heightPx: size, look: lookFor(player(a), kit, { role }), bowlerType }));
  const cw = ims[0]!.width + 2, ch = ims[0]!.height + 2;
  const cv = new Canvas(cw * ims.length + 2, ch + 2, PALETTE.grass);
  ims.forEach((im, i) => cv.blit(im, 1 + i * cw + 1, 2));
  return scaleCanvas(cv, scale);
}

/** All 8 shirt patterns on one pose. */
export function renderPatterns(size: number, scale = 3): Canvas {
  const ims = ALL_PATTERNS.flatMap((pt) => {
    const kit = { ...KITS.dark!, pattern: pt };
    const look = lookFor(player(), kit, { role: 'keeper', headwear: 'cap' });
    return [characterFrame({ role: 'umpire', anim: 'idle', frame: 0, heightPx: size, look: { ...look, uniform: 'kit', pads: false, gloves: 'none', headwear: 'cap' } })];
  });
  const cw = ims[0]!.width + 2;
  const cv = new Canvas(cw * ims.length + 2, ims[0]!.height + 4, PALETTE.grass);
  ims.forEach((im, i) => cv.blit(im, 1 + i * cw + 1, 2));
  return scaleCanvas(cv, scale);
}

const save = (name: string, cv: Canvas): void => { writeFileSync(`${OUT}/${name}.png`, encodePng(cv)); console.info(`wrote ${OUT}/${name}.png (${cv.width}x${cv.height})`); };

/** The broadcast-style composite: far end (batter, keeper, slips) and near end (bowler, umpire, non-striker). */
export function renderScene(kitBat: Kit, kitField: Kit, scale = 4): Canvas {
  const W = 384, H = 216;
  const cv = new Canvas(W, H, PALETTE.grass);
  // sky + stand strip, pitch trapezoid
  cv.rect(0, 0, W, 34, PALETTE.sky); cv.rect(0, 22, W, 14, PALETTE.skyLow);
  const ad = prop('adBoard', { widthPx: 120, heightPx: 9 });
  for (let i = 0; i < 4; i++) cv.blit(ad, 8 + i * 94, 40);
  for (let x = 0; x < W; x += 40) cv.blit(prop('crowd', { widthPx: 40, rows: 3, seed: x + 3, frame: (x / 40) & 1, colours: [PALETTE.red, PALETTE.blue, PALETTE.yellow, PALETTE.white, PALETTE.green] }), x, 21);
  cv.blit(prop('sightscreen', { widthPx: 56 }), 164, 56);
  for (let y = 70; y < H; y++) {
    const t = (y - 70) / (H - 70);
    const half = 14 + t * 70;
    cv.rect(Math.round(W / 2 - half), y, Math.round(half * 2), 1, PALETTE.pitch);
    if (y % 2 === 0) cv.rect(Math.round(W / 2 - half), y, 1, 1, PALETTE.pitchDark);
  }
  const bat = player({ battingHeadwear: 'helmet', hair: 'short' });
  const keeperP = player({ skin: 3, hair: 'crop', hairColour: 'black', fieldingHeadwear: 'none', facialHair: 'stubble' });
  const slip = player({ skin: 1, hair: 'wavy', hairColour: 'brown', fieldingHeadwear: 'cap', build: 'slim' });
  const slip2 = player({ skin: 4, hair: 'curly', hairColour: 'black', fieldingHeadwear: 'sunhat', build: 'stocky' });
  const bowlerP = player({ skin: 2, hair: 'mullet', hairColour: 'darkBrown', fieldingHeadwear: 'cap' });
  const ump = player({ skin: 1 });
  const nsP = player({ skin: 5, hair: 'curly', hairColour: 'black', battingHeadwear: 'helmet' });
  const place = (im: PixelImage, x: number, y: number) => cv.blit(im, x - im.anchorX, y - im.anchorY);
  const fr = (role: CharacterRole, anim: AnimName, p: Player, kit: Kit, h: number, frame = 0, bt?: BowlerType) =>
    characterFrame({ role, anim, frame, heightPx: h, look: lookFor(p, kit, { role }), bowlerType: bt });
  place(prop('stumps', { heightPx: 14 }), 192, 91);
  place(fr('batter', 'stance', bat, kitBat, 50), 204, 91);
  place(fr('keeper', 'crouch', keeperP, kitField, 40, 0), 190, 100);
  place(fr('fielder', 'idle', slip, kitField, 40), 160, 98);
  place(fr('fielder', 'idle', slip2, kitField, 38), 140, 98);
  place(prop('stumps', { heightPx: 22 }), 192, 188);
  place(fr('bowler', 'delivery', bowlerP, kitField, 72, 6, 'pace'), 224, 168);
  place(fr('umpire', 'idle', ump, kitField, 92), 128, 214);
  place(fr('batter', 'nonStriker', nsP, kitBat, 84), 270, 206);
  place(prop('ball', { sizePx: 3 }), 214, 120);
  place(prop('ballShadow', { widthPx: 7 }), 214, 140);
  return scaleCanvas(cv, scale);
}

function main(): void {
  mkdirSync(OUT, { recursive: true });
  const roles: [CharacterRole, BowlerType | undefined, string][] = [
    ['batter', undefined, 'batter'], ['bowler', 'pace', 'bowler-pace'], ['bowler', 'spin', 'bowler-spin'],
    ['keeper', undefined, 'keeper'], ['fielder', undefined, 'fielder'], ['umpire', undefined, 'umpire'],
  ];
  for (const [role, bt, name] of roles) {
    const sizes = SIZES[role];
    for (const [kn, kit] of Object.entries(KITS)) {
      sizes.forEach((size, si) => save(`${name}-${kn}-${size}`, renderSheet({ role, bowlerType: bt, size, kit, scale: si === 0 ? 3 : 2 })));
    }
    const anim = role === 'umpire' ? 'idle' : role === 'batter' ? 'stance' : role === 'bowler' ? 'idle' : role === 'keeper' ? 'stance' : 'idle';
    save(`lineup-${name}`, renderLineup(role, anim as AnimName, sizes[1], KITS.whites!, 3, bt));
  }
  save('patterns', renderPatterns(88, 3));
  save('scene', renderScene(TEST_KIT, KITS.dark!, 4));
  void TEST_KIT;
  worldSheets();
}

// ── T5b: field figures, grounds, landmarks, backdrops, logos ──
function tile(cv: Canvas, im: PixelImage, x: number, y: number): void { cv.blit(im, x, y); }

function worldSheets(): void {
  // field figures: per role, rows = anim x kit, columns = 8 facings x frames
  for (const role of FIELD_ROLES) {
    const CW = 22, CH = 18, gap = 3;
    const rows = FIELD_ANIMS.length * Object.keys(KITS).length;
    const cols = FIELD_FACINGS.length * 4;
    const cv = new Canvas(cols * CW + FIELD_FACINGS.length * gap + 2, rows * (CH + 1) + 2, PALETTE.grass);
    let r = 0;
    for (const anim of FIELD_ANIMS) for (const [kn, kit] of Object.entries(KITS)) {
      const look = lookFor(player({ skin: (r % 6) as 0 | 1 | 2 | 3 | 4 | 5 }), kit, { role: role as FieldRole });
      FIELD_FACINGS.forEach((facing, fi) => {
        for (let f = 0; f < FIELD_FRAMES[anim]; f++) {
          const x = 1 + fi * (4 * CW + gap) + f * CW, y = 1 + r * (CH + 1);
          cv.rect(x, y, CW, CH, (f + fi) % 2 ? PALETTE.grassDark : PALETTE.grass);
          const im = fieldFigure({ role: role as FieldRole, anim, frame: f, look, facing });
          tile(cv, im, x, y);
        }
      });
      cv.text(`${anim} ${kn}`, 2, 1 + r * (CH + 1) + 1, PALETTE.white);
      r++;
    }
    save(`field-figures-${role}`, scaleCanvas(cv, 2));
  }
  // the ball
  {
    const cv = new Canvas(220, 70, PALETTE.grass);
    [0, 0.5, 2, 5, 9].forEach((h, hi) => {
      for (let s = 0; s < 4; s++) {
        const fb = fieldBall({ height: h, seam: s, ball: hi % 2 ? 'red' : 'white' });
        const x = 10 + s * 12 + hi * 0, y = 10 + hi * 11;
        cv.blit(fb.shadow, x + 80 - fb.shadow.anchorX, y + 40 - fb.shadow.anchorY);
        cv.blit(fb.ball, x - fb.ball.anchorX + 80, y + 40 - fb.ball.anchorY - Math.round(fb.liftPx));
        cv.blit(fb.ball, x - fb.ball.anchorX, y - fb.ball.anchorY);
      }
    });
    save('field-ball', scaleCanvas(cv, 6));
  }
  // grounds at two scales, with the render time
  for (const id of ['AFG-ground', 'AUS-ground', 'SL-ground', 'final-venue', 'ENG-ground']) {
    const g = GROUNDS.find((x) => x.id === id)!;
    for (const scale of [1, 2]) {
      const m = 52 + 22;
      const w = Math.round((g.boundary.square + m) * 2 * scale), h = Math.round((g.boundary.straight + m) * 2 * scale);
      const t0 = performance.now();
      const im = drawGround({ ground: g, scale, originX: -(w / 2) / scale, originY: -(h / 2) / scale, width: w, height: h, sightscreen: id === 'AUS-ground' ? 'black' : 'white' });
      const ms = performance.now() - t0;
      console.info(`ground ${id} @${scale}x: ${w}x${h} in ${ms.toFixed(1)} ms`);
      writeFileSync(`${OUT}/ground-${id}-x${scale}.png`, encodePng(im, 1));
    }
  }
  // landmarks, both views
  {
    const cv = new Canvas(4 * 150, 3 * 100, '#8fc0ee');
    LANDMARK_IDS.forEach((id, i) => {
      const im = landmarkBackdrop(id);
      const cx = (i % 4) * 150, cy = Math.floor(i / 4) * 100;
      cv.rect(cx, cy + 92, 150, 8, PALETTE.grass);
      cv.blit(im, cx + 75 - im.anchorX, cy + 92 - im.anchorY);
      cv.text(id, cx + 2, cy + 2, PALETTE.ink);
    });
    save('landmarks-backdrop', scaleCanvas(cv, 2));
    const co = new Canvas(6 * 44, 2 * 56, PALETTE.grass);
    LANDMARK_IDS.forEach((id, i) => {
      const im = landmarkOverhead(id);
      const cx = (i % 6) * 44, cy = Math.floor(i / 6) * 56;
      co.blit(im, cx + 22 - im.anchorX, cy + 30 - im.anchorY);
      co.text(id.slice(0, 9), cx + 2, cy + 2, PALETTE.white);
    });
    save('landmarks-overhead', scaleCanvas(co, 4));
  }
  // delivery backdrops: four weather/light combinations on different grounds
  const combos: [string, string, Weather, BackdropLight][] = [
    ['ENG-ground', 'sunny-day', 'sunny', 'day'], ['AFG-ground', 'overcast-day', 'overcast', 'day'],
    ['BAN-ground', 'humid-dusk', 'humid', 'dusk'], ['SA-ground', 'sunny-floodlights', 'sunny', 'floodlights'],
    ['SL-ground', 'sunny-day', 'sunny', 'day'], ['NZ-ground', 'overcast-day', 'overcast', 'day'],
  ];
  for (const [gid, name, weather, light] of combos) {
    const g = GROUNDS.find((x) => x.id === gid)!;
    const im = deliveryBackdrop({ ground: g, width: 384, height: 216, weather, light, sponsors: SPONSORS, sightscreen: light === 'day' ? 'white' : 'black' });
    writeFileSync(`${OUT}/backdrop-${gid}-${name}.png`, encodePng(im, 2));
  }
  // logos and trophy at real size and 3x
  {
    const cv = new Canvas(400, 300, '#101a38');
    const t1 = sillyPointLogo(300);
    cv.blit(t1, 10, 8);
    const t2 = sillyPointLogo(192);
    cv.blit(t2, 10, 150);
    let x = 220;
    for (const s of [16, 24, 64, 96]) { const l = channelLogo(s); cv.blit(l, x, 170 + (s > 50 ? 0 : 0)); x += s + 6; if (x > 380) break; }
    cv.blit(trophy(40), 330, 8); cv.blit(trophy(64), 330, 60);
    save('logos-1x', scaleCanvas(cv, 2));
    save('logo-title-384', (() => { const c = new Canvas(384, 216, '#101a38'); c.blit(sillyPointLogo(340), 22, 30); return scaleCanvas(c, 3); })());
    const big = new Canvas(700, 300, '#101a38');
    let bx = 4;
    for (const s of [16, 24, 64, 96]) { const l = scaleImage(channelLogo(s), 3); big.blit(l, bx, 4); bx += l.width + 6; }
    save('logos-channel-3x', big);
    const tr = new Canvas(560, 340, '#101a38');
    let tx = 4;
    for (const s of [32, 64, 96]) { const l = scaleImage(trophy(s), 3); tr.blit(l, tx, 4); tx += l.width + 8; }
    save('logos-trophy-3x', tr);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
