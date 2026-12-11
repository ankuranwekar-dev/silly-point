import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CrowdCue, SfxId, TrackId } from '../core';
import { createAudio, CROWD_CUES, SFX_IDS, TRACK_IDS } from './index';
import { FakeContext } from './fakeContext';

const g = globalThis as unknown as Record<string, unknown>;

describe('with no AudioContext (Node, old browsers)', () => {
  it('constructs and every call is a quiet no-op', async () => {
    delete g.AudioContext;
    delete g.webkitAudioContext;
    const audio = createAudio();
    expect(audio.unlocked).toBe(false);
    await expect(audio.unlock()).resolves.toBeUndefined();
    expect(audio.unlocked).toBe(false);
    expect(() => {
      audio.playMusic('title', { loop: true, fadeInMs: 200 });
      audio.stopMusic(100);
      audio.sfx('batClean', { volume: 0.5, pan: -1, pitch: 1.2 });
      audio.setCrowd(0.5);
      audio.crowd('six', 1);
      audio.setVolumes({ master: 0.5, music: 2, sfx: NaN });
      expect(audio.level()).toBe(0);
    }).not.toThrow();
  });
});

describe('with a (strict, fake) AudioContext', () => {
  let warn: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    vi.useFakeTimers();
    FakeContext.instances = [];
    g.AudioContext = FakeContext;
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.useRealTimers();
    warn.mockRestore();
    delete g.AudioContext;
  });

  /** Runs the clock forward, firing the scheduler's timers as it goes. */
  function run(seconds: number): void {
    const ctx = FakeContext.instances[0]!;
    for (let i = 0; i < Math.round(seconds / 0.025); i++) {
      ctx.currentTime += 0.025;
      vi.advanceTimersByTime(25);
    }
  }

  it('is locked until unlock(), which is safe to repeat', async () => {
    const audio = createAudio();
    expect(audio.unlocked).toBe(false);
    audio.sfx('batClean');
    audio.crowd('six');
    expect(FakeContext.instances.length).toBe(0);
    await audio.unlock();
    expect(audio.unlocked).toBe(true);
    await audio.unlock();
    await audio.unlock();
    expect(audio.unlocked).toBe(true);
    expect(FakeContext.instances.length).toBe(1);
  });

  it('plays a silent buffer during unlock', async () => {
    const audio = createAudio();
    await audio.unlock();
    expect(FakeContext.instances[0]!.sourcesStarted).toBeGreaterThanOrEqual(1);
  });

  it('plays every sound effect, with and without options, without errors', async () => {
    const audio = createAudio();
    await audio.unlock();
    const ctx = FakeContext.instances[0]!;
    for (const id of SFX_IDS) {
      audio.sfx(id as SfxId);
      ctx.currentTime += 0.6;
      audio.sfx(id as SfxId, { volume: 0.3, pan: 0.7, pitch: 1.4 });
      ctx.currentTime += 0.6;
    }
    expect(ctx.sourcesStarted).toBeGreaterThan(100);
    expect(warn).not.toHaveBeenCalled();
  });

  it('plays every crowd cue and the bed at every level', async () => {
    const audio = createAudio();
    await audio.unlock();
    for (const level of [0, 0.5, 1]) {
      audio.setCrowd(level);
      run(2);
    }
    for (const cue of CROWD_CUES) {
      audio.crowd(cue as CrowdCue);
      audio.crowd(cue as CrowdCue, 0.2);
      audio.crowd(cue as CrowdCue, 1.5);
    }
    run(1);
    audio.setCrowd(-1);
    run(1);
    expect(warn).not.toHaveBeenCalled();
  });

  it('plays every track end to end through the scheduler', async () => {
    const audio = createAudio();
    await audio.unlock();
    for (const id of TRACK_IDS) {
      audio.playMusic(id as TrackId, { loop: true, fadeInMs: 100 });
      expect(audio.musicTrack).toBe(id);
      run(14);
      audio.stopMusic(200);
      expect(audio.musicTrack).toBeNull();
      run(0.5);
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it('one-shot tracks finish by themselves; looping ones carry on', async () => {
    const audio = createAudio();
    await audio.unlock();
    audio.playMusic('win');
    run(12);
    const before = FakeContext.instances[0]!.sourcesStarted;
    run(2);
    expect(FakeContext.instances[0]!.sourcesStarted).toBe(before);
    audio.playMusic('menu');
    run(1);
    const mid = FakeContext.instances[0]!.sourcesStarted;
    run(1);
    expect(FakeContext.instances[0]!.sourcesStarted).toBeGreaterThan(mid);
    expect(warn).not.toHaveBeenCalled();
  });

  it('music asked for before unlock starts once unlocked', async () => {
    const audio = createAudio();
    audio.playMusic('title');
    audio.setCrowd(0.4);
    expect(audio.musicTrack).toBeNull();
    await audio.unlock();
    expect(audio.musicTrack).toBe('title');
    run(0.5);
    expect(warn).not.toHaveBeenCalled();
  });

  it('volumes are clamped and tolerate junk', async () => {
    const audio = createAudio();
    audio.setVolumes({ master: 5, music: -1, sfx: NaN });
    await audio.unlock();
    audio.setVolumes({ crowd: 0.2 });
    expect(warn).not.toHaveBeenCalled();
  });
});
