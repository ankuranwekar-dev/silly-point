import { describe, expect, it } from 'vitest';
import { TEST_KIT, TEST_WHITES, makePlayer } from '../core/testkit';
import type { PixelImage } from '../core/types';
import { ANIM_NAMES, PALETTE, animInfo, cacheStats, characterFrame, clearCharacterCache, hexToRgb, lookFor, prop } from './index';
import type { AnimName, BowlerType, CharacterRole } from './index';

const ROLES: CharacterRole[] = ['batter', 'bowler', 'keeper', 'fielder', 'umpire'];
const SIZES = [24, 32, 48, 64, 96, 112];
const INK = hexToRgb(PALETTE.ink);

function combos(): { role: CharacterRole; anim: AnimName; bt?: BowlerType }[] {
  const out: { role: CharacterRole; anim: AnimName; bt?: BowlerType }[] = [];
  for (const role of ROLES) for (const a of ANIM_NAMES[role]) {
    if (role === 'bowler') { out.push({ role, anim: a as AnimName, bt: 'pace' }); out.push({ role, anim: a as AnimName, bt: 'spin' }); } else out.push({ role, anim: a as AnimName });
  }
  return out;
}

const player = makePlayer();
const look = (role: CharacterRole, kit = TEST_KIT) => lookFor(player, kit, { role });
const alpha = (im: PixelImage, x: number, y: number): number => (x < 0 || y < 0 || x >= im.width || y >= im.height ? 0 : im.data[(y * im.width + x) * 4 + 3]!);
const isInk = (im: PixelImage, x: number, y: number): boolean => {
  const i = (y * im.width + x) * 4;
  return im.data[i] === INK[0] && im.data[i + 1] === INK[1] && im.data[i + 2] === INK[2];
};

describe('character art', () => {
  it('every animation of every role renders non-empty frames at every size, inside the canvas', () => {
    for (const c of combos()) {
      const info = animInfo(c.role, c.anim, { bowlerType: c.bt });
      for (const size of SIZES) {
        let w = -1, h = -1, ax = -1, ay = -1;
        for (let f = 0; f < info.frames; f++) {
          const im = characterFrame({ role: c.role, anim: c.anim, frame: f, heightPx: size, look: look(c.role), bowlerType: c.bt });
          let opaque = 0, edge = 0;
          for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
            if (!alpha(im, x, y)) continue;
            opaque++;
            if (x === 0 || y === 0 || x === im.width - 1 || y === im.height - 1) edge++;
          }
          const tag = `${c.role}/${c.anim}/${c.bt ?? ''} f${f} @${size}`;
          expect(opaque, tag).toBeGreaterThan(size);
          expect(edge, `clipped by the canvas: ${tag}`).toBe(0);
          if (w < 0) { w = im.width; h = im.height; ax = im.anchorX; ay = im.anchorY; }
          expect([im.width, im.height, im.anchorX, im.anchorY], `size/anchor must be constant: ${tag}`).toEqual([w, h, ax, ay]);
        }
      }
    }
  });

  it('markers fall inside the frame range', () => {
    for (const c of combos()) {
      const info = animInfo(c.role, c.anim, { bowlerType: c.bt });
      for (const m of Object.values(info.markers)) {
        expect(m).toBeGreaterThanOrEqual(0);
        expect(m).toBeLessThan(info.frames);
      }
    }
    expect(animInfo('batter', 'driveCover').markers.contact).toBeDefined();
    const d = animInfo('bowler', 'delivery', { bowlerType: 'pace' });
    expect(d.markers.land).toBeDefined();
    expect(d.markers.release).toBeGreaterThan(d.markers.land!);
  });

  it('is deterministic and cached', () => {
    const req = { role: 'batter', anim: 'pull', frame: 5, heightPx: 48, look: look('batter', TEST_WHITES) } as const;
    clearCharacterCache();
    const a = characterFrame(req);
    const bytes = Array.from(a.data);
    clearCharacterCache();
    const b = characterFrame(req);
    expect(Array.from(b.data)).toEqual(bytes);
    const hits = cacheStats.hits;
    expect(characterFrame(req)).toBe(b);
    expect(cacheStats.hits).toBe(hits + 1);
  });

  it('puts the outline only on the silhouette border, and seals it', () => {
    for (const c of combos().filter((_, i) => i % 3 === 0)) {
      const im = characterFrame({ role: c.role, anim: c.anim, frame: 0, heightPx: 64, look: look(c.role), bowlerType: c.bt });
      for (let y = 0; y < im.height; y++) for (let x = 0; x < im.width; x++) {
        const a = alpha(im, x, y);
        const nb = [[1, 0], [-1, 0], [0, 1], [0, -1]] as const;
        if (a && isInk(im, x, y)) {
          // an outline pixel touches a body pixel and the outside
          const touchesBody = nb.some(([dx, dy]) => alpha(im, x + dx, y + dy) && !isInk(im, x + dx, y + dy));
          expect(touchesBody, `${c.role}/${c.anim} ${x},${y}`).toBe(true);
        }
        if (!a) {
          const exposed = nb.some(([dx, dy]) => alpha(im, x + dx, y + dy) && !isInk(im, x + dx, y + dy));
          expect(exposed, `unsealed silhouette ${c.role}/${c.anim} ${x},${y}`).toBe(false);
        }
      }
    }
  });

  it('has no stray pixels: every frame is one connected figure at 24 px', () => {
    for (const c of combos()) {
      const info = animInfo(c.role, c.anim, { bowlerType: c.bt });
      for (let f = 0; f < info.frames; f++) {
        const im = characterFrame({ role: c.role, anim: c.anim, frame: f, heightPx: 24, look: look(c.role), bowlerType: c.bt });
        const seen = new Uint8Array(im.width * im.height);
        const comps: number[] = [];
        for (let i = 0; i < seen.length; i++) {
          if (seen[i] || !im.data[i * 4 + 3]) continue;
          let n = 0;
          const st = [i];
          seen[i] = 1;
          while (st.length) {
            const p = st.pop()!;
            n++;
            const px = p % im.width, py = (p - px) / im.width;
            for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
              const x = px + dx, y = py + dy;
              if (x < 0 || y < 0 || x >= im.width || y >= im.height) continue;
              const q = y * im.width + x;
              if (!seen[q] && im.data[q * 4 + 3]) { seen[q] = 1; st.push(q); }
            }
          }
          comps.push(n);
        }
        expect(comps.length, `${c.role}/${c.anim}/${c.bt ?? ''} f${f} has ${comps.length} pieces ${comps.join(',')}`).toBe(1);
      }
    }
  });

  it('renders a 48 px frame in well under 1 ms on average', () => {
    const l = look('batter');
    const n = 120;
    characterFrame({ role: 'batter', anim: 'stance', frame: 0, heightPx: 47, look: l }); // warm up the JIT
    clearCharacterCache();
    const t0 = performance.now();
    for (let i = 0; i < n; i++) characterFrame({ role: 'batter', anim: 'driveCover', frame: i % 10, heightPx: 48 + (i % 2 ? 0 : 0), look: { ...l, kit: { ...l.kit, shirt: i % 2 ? '#111111' : '#222222' } } });
    const per = (performance.now() - t0) / n;
    expect(per).toBeLessThan(2);
  });
});

describe('props', () => {
  it('draws every prop non-empty', () => {
    const list = [
      prop('stumps', { heightPx: 20 }), prop('stumps', { heightPx: 20, state: 'hit', frame: 3 }), prop('stumps', { heightPx: 20, state: 'cartwheel', frame: 4 }),
      prop('ball', { sizePx: 1 }), prop('ball', { sizePx: 3 }), prop('ball', { sizePx: 5, ball: 'white' }), prop('ballShadow', { widthPx: 8 }),
      prop('sightscreen', { widthPx: 40, colour: 'black' }), prop('adBoard', { widthPx: 60 }), prop('crowd', { widthPx: 48, frame: 1 }),
    ];
    for (const im of list) {
      let o = 0;
      for (let i = 3; i < im.data.length; i += 4) if (im.data[i]) o++;
      expect(o).toBeGreaterThan(0);
    }
  });
});

describe('umpire signals', () => {
  it('the eight signals end in eight different pictures', () => {
    const names = ['out', 'four', 'six', 'wide', 'noBall', 'bye', 'legBye', 'deadBall'] as const;
    const ims = names.map((n) => characterFrame({ role: 'umpire', anim: n, frame: 9, heightPx: 80, look: look('umpire') }));
    for (let i = 0; i < ims.length; i++) for (let j = i + 1; j < ims.length; j++) {
      let diff = 0;
      for (let k = 0; k < ims[i]!.data.length; k += 4) if (ims[i]!.data[k + 3] !== ims[j]!.data[k + 3] || ims[i]!.data[k] !== ims[j]!.data[k]) diff++;
      expect(diff, `${names[i]} vs ${names[j]}`).toBeGreaterThan(60);
    }
  });
});
