import { describe, expect, it } from 'vitest';
import type { BallEvent } from '../../core';
import { soundsFor } from './sounds';

describe('soundsFor', () => {
  it('maps a clean middle to a bat sound and nothing else to the crowd', () => {
    const ev: BallEvent[] = [
      { t: 100, kind: 'shot', shot: 'coverDrive', timing: 'perfect' },
      { t: 100, kind: 'middled' },
    ];
    const out = soundsFor(ev, 0);
    expect(out.sfx.map((s) => s.sfx)).toEqual(['batBig']);
    expect(out.crowd).toEqual([]);
  });

  it('plays a swish for a miss and the stumps for a bowled', () => {
    const ev: BallEvent[] = [
      { t: 90, kind: 'shot', shot: 'coverDrive', timing: 'late' },
      { t: 90, kind: 'beaten' },
      { t: 95, kind: 'hitStumps', by: 'ball' },
    ];
    const out = soundsFor(ev, 0);
    expect(out.sfx.map((s) => s.sfx)).toEqual(['swish', 'stumps']);
    expect(out.crowd.map((c) => c.cue)).toEqual(['groan']);
  });

  it('only returns sounds for events after the cursor, so nothing plays twice', () => {
    const ev: BallEvent[] = [
      { t: 1, kind: 'release', speedKph: 140, variation: 'stock' },
      { t: 60, kind: 'pitched', at: { x: 0, y: 5 } },
    ];
    expect(soundsFor(ev, 0).sfx.map((s) => s.sfx)).toEqual(['speedGun', 'bounce']);
    expect(soundsFor(ev, 1).sfx.map((s) => s.sfx)).toEqual(['bounce']);
    expect(soundsFor(ev, 2).sfx).toEqual([]);
  });

  it('uses a block sound for a defensive shot and an edge sound for an edge', () => {
    const block: BallEvent[] = [{ t: 5, kind: 'shot', shot: 'blockFront', timing: 'good' }, { t: 5, kind: 'middled' }];
    expect(soundsFor(block, 0).sfx.map((s) => s.sfx)).toEqual(['batBlock']);
    const edge: BallEvent[] = [{ t: 5, kind: 'shot', shot: 'blockFront', timing: 'good' }, { t: 5, kind: 'edged', edge: 'thin' }];
    expect(soundsFor(edge, 0).sfx.map((s) => s.sfx)).toEqual(['batEdge']);
  });
});
