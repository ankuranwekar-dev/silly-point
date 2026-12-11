/**
 * Trajectory plots: side elevation (z against y) and top view (x against y, lateral
 * axis exaggerated) of deliveries from the real physics model. PNGs go to tools/out/trajectory/.
 * Run: npm run trajectory
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { HALF_PITCH, STRIKER_CREASE_Y, BOWLER_CREASE_Y, STUMPS_HALF_WIDTH, STUMPS_HEIGHT, WIDE_LINE_ONEDAY, VARIATIONS_BY_STYLE, SIM_DT } from '../src/core/constants';
import { makeBallSetup, makeBowling, makePlayer } from '../src/core/testkit';
import type { BowlingStyle, Hand, PitchType, Variation, Weather } from '../src/core/types';
import { naturalPath } from '../src/sim/physics';
import { PX, PY, PZ, STRIDE } from '../src/sim/physics/flight';
import { encodePng } from './png';

// ─── tiny raster + 5x7 font ────────────────────────────────────────────────────
const FONT: Record<string, number[]> = {};
const rows = `20:00,00,00,00,00|21:00,00,5F,00,00|28:00,1C,22,41,00|29:00,41,22,1C,00|2B:08,08,3E,08,08|2C:00,50,30,00,00|2D:08,08,08,08,08|2E:00,60,60,00,00|2F:20,10,08,04,02|30:3E,51,49,45,3E|31:00,42,7F,40,00|32:42,61,51,49,46|33:21,41,45,4B,31|34:18,14,12,7F,10|35:27,45,45,45,39|36:3C,4A,49,49,30|37:01,71,09,05,03|38:36,49,49,49,36|39:06,49,49,29,1E|3A:00,36,36,00,00|3D:14,14,14,14,14|41:7E,11,11,11,7E|42:7F,49,49,49,36|43:3E,41,41,41,22|44:7F,41,41,22,1C|45:7F,49,49,49,41|46:7F,09,09,09,01|47:3E,41,49,49,7A|48:7F,08,08,08,7F|49:00,41,7F,41,00|4A:20,40,41,3F,01|4B:7F,08,14,22,41|4C:7F,40,40,40,40|4D:7F,02,0C,02,7F|4E:7F,04,08,10,7F|4F:3E,41,41,41,3E|50:7F,09,09,09,06|51:3E,41,51,21,5E|52:7F,09,19,29,46|53:46,49,49,49,31|54:01,01,7F,01,01|55:3F,40,40,40,3F|56:1F,20,40,20,1F|57:3F,40,38,40,3F|58:63,14,08,14,63|59:07,08,70,08,07|5A:61,51,49,45,43`;
for (const r of rows.split('|')) {
  const [code, cols] = r.split(':');
  FONT[String.fromCharCode(parseInt(code!, 16))] = cols!.split(',').map((h) => parseInt(h, 16));
}

class Canvas {
  data: Uint8ClampedArray;
  constructor(readonly width: number, readonly height: number, bg: [number, number, number]) {
    this.data = new Uint8ClampedArray(width * height * 4);
    for (let i = 0; i < width * height; i++) { this.data[i * 4] = bg[0]; this.data[i * 4 + 1] = bg[1]; this.data[i * 4 + 2] = bg[2]; this.data[i * 4 + 3] = 255; }
  }
  px(x: number, y: number, c: [number, number, number]): void {
    const ix = Math.round(x), iy = Math.round(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    const o = (iy * this.width + ix) * 4;
    this.data[o] = c[0]; this.data[o + 1] = c[1]; this.data[o + 2] = c[2];
  }
  rect(x: number, y: number, w: number, h: number, c: [number, number, number]): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) this.px(x + i, y + j, c);
  }
  line(x0: number, y0: number, x1: number, y1: number, c: [number, number, number], t = 1, dash = 0): void {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0)));
    for (let i = 0; i <= n; i++) {
      if (dash && Math.floor(i / dash) % 2 === 1) continue;
      const x = x0 + ((x1 - x0) * i) / n, y = y0 + ((y1 - y0) * i) / n;
      for (let a = 0; a < t; a++) for (let b = 0; b < t; b++) this.px(x + a - (t >> 1), y + b - (t >> 1), c);
    }
  }
  circle(cx: number, cy: number, r: number, c: [number, number, number], fill = false): void {
    for (let a = -r; a <= r; a++) for (let b = -r; b <= r; b++) {
      const d = Math.hypot(a, b);
      if (fill ? d <= r : Math.abs(d - r) < 0.8) this.px(cx + a, cy + b, c);
    }
  }
  text(s: string, x: number, y: number, c: [number, number, number], scale = 2): void {
    let cx = x;
    for (const ch of s.toUpperCase()) {
      const g = FONT[ch] ?? FONT[' ']!;
      for (let col = 0; col < 5; col++) for (let row = 0; row < 7; row++) {
        if ((g[col]! >> row) & 1) this.rect(cx + col * scale, y + row * scale, scale, scale, c);
      }
      cx += 6 * scale;
    }
  }
}

type RGB = [number, number, number];
const COLOURS: RGB[] = [[200, 40, 40], [30, 90, 200], [20, 140, 60], [220, 130, 0], [140, 40, 170], [0, 150, 160], [90, 90, 90], [200, 60, 140]];
const INK: RGB = [30, 30, 40];
const GREY: RGB = [190, 190, 180];

// ─── paths ──────────────────────────────────────────────────────────────────────
interface Trace { pts: { x: number; y: number; z: number }[]; pitch: { x: number; y: number } | null; kph: number; label: string; colour: RGB }

interface Opts {
  style: BowlingStyle; variation: Variation; targetY: number; targetX?: number; bats?: Hand;
  pitch?: PitchType; weather?: Weather; age?: number; wear?: number; seed?: number; label?: string; colour?: RGB;
  movement?: number;
}

function trace(o: Opts): Trace {
  const bowler = makePlayer({ bowling: makeBowling(o.style, { accuracy: 99, skill: 99, movement: o.movement ?? 80, variations: [...VARIATIONS_BY_STYLE[o.style]] }) });
  const striker = makePlayer({ bats: o.bats ?? 'R' });
  const setup = makeBallSetup({
    seed: o.seed ?? 7, bowler, striker,
    conditions: { pitch: o.pitch ?? 'flat', wear: o.wear ?? 0.3, weather: o.weather ?? 'overcast', light: 'day', ballAgeOvers: o.age ?? 0, ball: 'red' },
  });
  const { rel, path } = naturalPath(setup, { bowlerId: bowler.id, variation: o.variation, side: 'over', target: { x: o.targetX ?? 0, y: o.targetY }, releaseError: 0 }, { noScatter: true });
  const pts = [];
  for (let k = 0; k < path.n; k++) pts.push({ x: path.data[k * STRIDE + PX]!, y: path.data[k * STRIDE + PY]!, z: path.data[k * STRIDE + PZ]! });
  return { pts, pitch: path.pitchAt, kph: rel.speedKph, label: o.label ?? o.variation, colour: o.colour ?? COLOURS[0]! };
}

// ─── figure ─────────────────────────────────────────────────────────────────────
const W = 1100, LEFT = 50, Y0 = -10.5, Y1 = 12;
const S = (W - LEFT - 20) / (Y1 - Y0);
const LAT = 3; // lateral exaggeration in the top view
const sx = (y: number): number => LEFT + (y - Y0) * S;

function figure(title: string, traces: Trace[], opts: { latRange?: number; bats?: Hand } = {}): Canvas {
  const latR = opts.latRange ?? 1.4;
  const sideH = 3.4 * S, topH = 2 * latR * S * LAT;
  const H = Math.ceil(60 + sideH + 40 + topH + 50 + traces.length * 18);
  const c = new Canvas(W, H, [244, 241, 230]);
  c.text(title, 10, 8, INK, 2);
  const sideTop = 40, sideBase = sideTop + sideH;
  const sz = (z: number): number => sideBase - z * S;
  // side panel
  c.line(LEFT, sideBase, W - 20, sideBase, INK, 1);
  c.rect(sx(-HALF_PITCH), sideBase, (2 * HALF_PITCH) * S, 4, [214, 190, 140]);
  for (const sgn of [-1, 1]) {
    c.rect(sx(sgn * HALF_PITCH) - 2, sz(STUMPS_HEIGHT), 4, STUMPS_HEIGHT * S, INK);
    c.line(sx(sgn * (HALF_PITCH - 1.22)), sideBase - 8, sx(sgn * (HALF_PITCH - 1.22)), sideBase + 2, INK, 1);
  }
  c.line(sx(Y0), sz(1.0), sx(Y1), sz(1.0), GREY, 1, 6);
  c.line(sx(Y0), sz(1.85), sx(Y1), sz(1.85), GREY, 1, 6);
  c.text('1.0M WAIST', 8, sz(1.0) - 4, GREY, 1);
  c.text('1.85M HEAD', 8, sz(1.85) - 4, GREY, 1);
  c.text('SIDE VIEW: Z AGAINST Y (BOWLER AT LEFT)', LEFT, sideTop - 12, INK, 1);
  // top panel
  const topTop = sideBase + 40, topMid = topTop + topH / 2;
  const tx = (x: number): number => topMid + x * S * LAT;
  c.text(`TOP VIEW: LATERAL X EXAGGERATED ${LAT}X, +X = SCREEN RIGHT FROM BEHIND BOWLER`, LEFT, topTop - 12, INK, 1);
  c.rect(sx(-HALF_PITCH), tx(-1.525), 2 * HALF_PITCH * S, 3.05 * S * LAT, [226, 210, 170]);
  for (const sgn of [-1, 1]) {
    c.rect(sx(sgn * HALF_PITCH) - 2, tx(-STUMPS_HALF_WIDTH), 4, 2 * STUMPS_HALF_WIDTH * S * LAT, INK);
    c.line(sx(sgn * (HALF_PITCH - 1.22)), tx(-1.4), sx(sgn * (HALF_PITCH - 1.22)), tx(1.4), INK, 1);
  }
  c.line(sx(BOWLER_CREASE_Y), tx(0), sx(STRIKER_CREASE_Y), tx(0), GREY, 1, 4);
  for (const w of [-WIDE_LINE_ONEDAY, WIDE_LINE_ONEDAY]) c.line(sx(Y0), tx(w), sx(Y1), tx(w), [230, 150, 150], 1, 5);
  const rightBat = (opts.bats ?? 'R') === 'R';
  c.text(rightBat ? 'OFF SIDE (R-HAND)' : 'LEG SIDE (L-HAND)', W - 220, tx(-latR) + 4, GREY, 1);
  c.text(rightBat ? 'LEG SIDE (R-HAND)' : 'OFF SIDE (L-HAND)', W - 220, tx(latR) - 12, GREY, 1);
  // traces
  const legendY = topTop + topH + 20;
  traces.forEach((t, i) => {
    for (let k = 1; k < t.pts.length; k++) {
      const a = t.pts[k - 1]!, b = t.pts[k]!;
      if (b.y > 11.4) break;
      c.line(sx(a.y), sz(a.z), sx(b.y), sz(b.z), t.colour, 2);
      if (Math.abs(tx(b.x) - topMid) < topH / 2 + 5) c.line(sx(a.y), tx(a.x), sx(b.y), tx(b.x), t.colour, 2);
      if (k % 12 === 0) { c.circle(sx(b.y), sz(b.z), 2, t.colour, true); c.circle(sx(b.y), tx(b.x), 2, t.colour, true); }
    }
    if (t.pitch) {
      c.circle(sx(t.pitch.y), tx(t.pitch.x), 5, t.colour);
      c.circle(sx(t.pitch.y), sideBase - 2, 5, t.colour);
      c.text(`${t.pitch.y.toFixed(1)}`, sx(t.pitch.y) - 8, sideBase + 8, t.colour, 1);
    }
    const end = t.pts.filter((p) => p.y <= STRIKER_CREASE_Y + 0.05).pop();
    c.rect(10, legendY + i * 18, 14, 10, t.colour);
    c.text(`${t.label} ${t.kph.toFixed(0)}KPH  PITCH ${t.pitch ? t.pitch.y.toFixed(1) : '-'}  X AT CREASE ${end ? end.x.toFixed(2) : '-'}`, 32, legendY + i * 18, INK, 1);
  });
  return c;
}

function save(name: string, c: Canvas): void {
  writeFileSync(`tools/out/trajectory/${name}.png`, encodePng({ width: c.width, height: c.height, data: c.data }));
  console.info('wrote', name);
}

// ─── the set ────────────────────────────────────────────────────────────────────
mkdirSync('tools/out/trajectory', { recursive: true });
const col = (i: number): RGB => COLOURS[i % COLOURS.length]!;

// Lengths, fast bowler, stock: yorker, full, good, short, bouncer.
const lens: [string, number][] = [['YORKER', 9.0], ['FULL', 7.0], ['GOOD', 4.8], ['SHORT', 3.0], ['BOUNCER', 1.2]];
save('fast-lengths', figure('FAST STOCK: LENGTHS (FLAT, OVERCAST)', lens.map(([n, y], i) => trace({ style: 'fast', variation: 'stock', targetY: y, label: n, colour: col(i) }))));

for (const bats of ['R', 'L'] as Hand[]) {
  const sfx = bats === 'R' ? 'rh' : 'lh';
  const mk = (style: BowlingStyle, vars: Variation[], y: number, extra: Partial<Opts> = {}): Trace[] =>
    vars.map((v, i) => trace({ style, variation: v, targetY: y, bats, label: v, colour: col(i), ...extra }));
  save(`fast-swing-${sfx}`, figure(`FAST SWING NEW BALL, ${bats} BATTER`, mk('fast', ['stock', 'outswing', 'inswing', 'offCutter', 'legCutter'], 5.0, { pitch: 'green' }), { bats, latRange: 1.0 }));
  save(`offspin-${sfx}`, figure(`OFF SPIN, ${bats} BATTER`, mk('offSpin', VARIATIONS_BY_STYLE.offSpin as Variation[], 5.0, { pitch: 'dusty', wear: 0.6 }), { bats, latRange: 1.4 }));
  save(`legspin-${sfx}`, figure(`LEG SPIN, ${bats} BATTER`, mk('legSpin', VARIATIONS_BY_STYLE.legSpin as Variation[], 5.0, { pitch: 'dusty', wear: 0.6 }), { bats, latRange: 1.4 }));
  save(`leftorth-${sfx}`, figure(`LEFT ARM ORTHODOX, ${bats} BATTER`, mk('leftArmOrthodox', VARIATIONS_BY_STYLE.leftArmOrthodox as Variation[], 5.0, { pitch: 'dusty', wear: 0.6 }), { bats, latRange: 1.4 }));
  save(`leftwrist-${sfx}`, figure(`LEFT ARM WRIST SPIN, ${bats} BATTER`, mk('leftArmWrist', VARIATIONS_BY_STYLE.leftArmWrist as Variation[], 5.0, { pitch: 'dusty', wear: 0.6 }), { bats, latRange: 1.4 }));
}

save('spin-side-loop', figure('LEG SPIN SIDE VIEW: STOCK, FLIGHT-LIKE TOP SPINNER, SEAMER FOR SCALE', [
  trace({ style: 'legSpin', variation: 'stock', targetY: 5, label: 'LEG SPIN STOCK', colour: col(0) }),
  trace({ style: 'legSpin', variation: 'topSpinner', targetY: 5, label: 'TOP SPINNER', colour: col(1) }),
  trace({ style: 'offSpin', variation: 'flighted', targetY: 5, label: 'OFF SPIN FLIGHTED', colour: col(2) }),
  trace({ style: 'offSpin', variation: 'quicker', targetY: 5, label: 'OFF SPIN QUICKER', colour: col(3) }),
  trace({ style: 'fast', variation: 'stock', targetY: 5, label: 'FAST', colour: col(4) }),
]));
save('pitch-types', figure('SEAMER AND LEG SPIN ON FOUR PITCHES (TOP VIEW)', (['green', 'flat', 'dusty', 'cracked'] as PitchType[]).flatMap((p, i) => [
  trace({ style: 'fast', variation: 'stock', targetY: 5, pitch: p, label: `FAST ${p}`, colour: col(i), seed: 11 }),
  trace({ style: 'legSpin', variation: 'stock', targetY: 5, pitch: p, wear: 0.6, label: `LEG SPIN ${p}`, colour: col(i + 4), seed: 11 }),
]), { latRange: 1.3 }));
save('ball-age', figure('OUTSWING NEW VS OLD BALL, OVERCAST VS SUNNY', [
  trace({ style: 'fast', variation: 'outswing', targetY: 5, age: 0, weather: 'overcast', label: 'NEW OVERCAST', colour: col(0) }),
  trace({ style: 'fast', variation: 'outswing', targetY: 5, age: 0, weather: 'sunny', label: 'NEW SUNNY', colour: col(1) }),
  trace({ style: 'fast', variation: 'outswing', targetY: 5, age: 25, weather: 'overcast', label: 'AGE 25', colour: col(2) }),
  trace({ style: 'fast', variation: 'outswing', targetY: 5, age: 40, weather: 'overcast', label: 'AGE 40', colour: col(3) }),
], { latRange: 1.0 }));
void SIM_DT;
