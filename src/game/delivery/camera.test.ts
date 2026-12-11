import { describe, expect, it } from 'vitest';
import { HALF_PITCH, PITCH_WIDTH, SCREEN_H, SCREEN_W } from '../../core';
import { groundXAtColumn, groundYAtRow, horizonRow, project, scaleAt } from './camera';

describe('delivery camera', () => {
  it('moves up the screen and shrinks monotonically as the ground point gets further away', () => {
    let prev = project(0, -30, 0);
    for (let y = -28; y <= 60; y += 2) {
      const p = project(0, y, 0);
      expect(p.sy).toBeLessThan(prev.sy);
      expect(p.scale).toBeLessThan(prev.scale);
      expect(p.depth).toBeGreaterThan(prev.depth);
      prev = p;
    }
  });

  it('puts all four pitch corners and both sets of stumps on screen', () => {
    const half = PITCH_WIDTH / 2;
    for (const y of [-HALF_PITCH, HALF_PITCH]) {
      for (const x of [-half, half, 0]) {
        const p = project(x, y, 0);
        expect(p.visible).toBe(true);
        expect(p.sx).toBeGreaterThan(0);
        expect(p.sx).toBeLessThan(SCREEN_W);
        expect(p.sy).toBeGreaterThan(0);
        expect(p.sy).toBeLessThan(SCREEN_H);
      }
    }
    // The stumps' tops are on screen too.
    expect(project(0, -HALF_PITCH, 0.711).sy).toBeGreaterThan(0);
  });

  it('draws the far end of the pitch narrower than the near end', () => {
    const half = PITCH_WIDTH / 2;
    const near = project(half, -HALF_PITCH, 0).sx - project(-half, -HALF_PITCH, 0).sx;
    const far = project(half, HALF_PITCH, 0).sx - project(-half, HALF_PITCH, 0).sx;
    expect(far).toBeLessThan(near);
    expect(far).toBeGreaterThan(near * 0.5);
  });

  it('sends lines running down the pitch to one vanishing point on the centre line', () => {
    const vp = horizonRow();
    for (const x of [-1.5, 1.5, 6]) {
      const p = project(x, 1e6, 0);
      expect(p.sx).toBeCloseTo(SCREEN_W / 2, 0);
      expect(p.sy).toBeCloseTo(vp, 0);
    }
    expect(project(0, 40, 0).sy).toBeGreaterThan(vp);
  });

  it('lifts a point with height and keeps the shadow below the ball', () => {
    const g = project(0.3, 4, 0);
    const b = project(0.3, 4, 1.5);
    expect(b.sy).toBeLessThan(g.sy);
    // The tilted lens changes depth a little with height, so x shifts by a fraction of a pixel.
    expect(Math.abs(b.sx - g.sx)).toBeLessThan(0.6);
  });

  it('inverts the ground projection row by row', () => {
    for (const y of [-15, -10, 0, 9, 25, 40]) {
      const row = project(0, y, 0).sy;
      expect(groundYAtRow(row)).toBeCloseTo(y, 4);
    }
    expect(groundXAtColumn(project(1.2, 5, 0).sx, 5)).toBeCloseTo(1.2, 6);
    expect(groundYAtRow(horizonRow() - 5)).toBeNull();
  });

  it('gives the batter about 48 px and the bowler 64-96 px, as the art expects', () => {
    expect(scaleAt(9.25) * 1.8).toBeGreaterThan(42);
    expect(scaleAt(9.25) * 1.8).toBeLessThan(54);
    expect(scaleAt(-8.7) * 1.85).toBeGreaterThan(60);
    expect(scaleAt(-23.7) * 1.85).toBeLessThan(100);
  });

  it('flags a ball that has passed over the camera as not visible', () => {
    expect(project(0, -80, 1).visible).toBe(false);
  });
});
