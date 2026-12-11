/**
 * createAudio(): the AudioApi implementation. The Web Audio graph is only built on the
 * first unlock(), from inside the user's tap, because that is the only moment iOS lets
 * a page start sound. Before that every call is remembered or quietly dropped.
 */
import type { AudioApi, CrowdCue, SfxId, Settings, TrackId } from '../core';
import { Crowd } from './crowd';
import { clamp, mulberry32 } from './dsp';
import { MusicPlayer } from './player';
import { compileSong } from './schedule';
import type { CompiledSong } from './schedule';
import { SFX } from './sfx';
import { SONGS } from './songs';
import { Synth } from './synth';
import { BUS_TRIM, COMPRESSOR, DEFAULT_VOLUMES, MAX_SFX_PER_100MS, REVERB, UNLOCK_TIMEOUT_MS } from './tuning';

type Volumes = Settings['volume'];

/** What the lab page needs beyond the game's AudioApi. */
export interface AudioEngine extends AudioApi {
  /** Track currently playing, or null. */
  readonly musicTrack: TrackId | null;
  /** Recent output loudness 0..1, for a meter. */
  level(): number;
}

interface Graph {
  ctx: AudioContext;
  synth: Synth;
  master: GainNode;
  buses: { music: GainNode; sfx: GainNode; crowd: GainNode };
  analyser: AnalyserNode;
  player: MusicPlayer;
  crowd: Crowd;
}

interface AudioCtor { new (opts?: AudioContextOptions): AudioContext }

function audioConstructor(): AudioCtor | null {
  const g = globalThis as unknown as { AudioContext?: AudioCtor; webkitAudioContext?: AudioCtor };
  return g.AudioContext ?? g.webkitAudioContext ?? null;
}

const loudness = new Float32Array(1024);

export function createAudio(): AudioEngine {
  const Ctor = audioConstructor();
  const volumes: Volumes = { ...DEFAULT_VOLUMES };
  const rand = mulberry32((Date.now() ^ 0x9e3779b9) >>> 0);
  let graph: Graph | null = null;
  let unlockedOnce = false;
  let pendingMusic: { track: TrackId; loop?: boolean; fadeInMs?: number } | null = null;
  let crowdLevel = -1;
  const lastPlayed = new Map<SfxId, number>();
  const recent: number[] = [];
  let compiled: Record<TrackId, CompiledSong> | null = null;
  let warned = false;

  const warnOnce = (e: unknown): void => {
    if (warned) return;
    warned = true;
    console.warn('Audio error (further ones are silenced):', e);
  };

  function applyVolumes(): void {
    if (!graph) return;
    const t = graph.ctx.currentTime;
    const set = (g: GainNode, v: number): void => {
      g.gain.setTargetAtTime(clamp(v, 0, 1), t, 0.02);
    };
    set(graph.master, volumes.master);
    set(graph.buses.music, volumes.music * BUS_TRIM.music);
    set(graph.buses.sfx, volumes.sfx * BUS_TRIM.sfx);
    set(graph.buses.crowd, volumes.crowd * BUS_TRIM.crowd);
  }

  function build(): Graph | null {
    if (graph) return graph;
    if (!Ctor) return null;
    try {
      const ctx = new Ctor({ latencyHint: 'interactive' });
      const synth = new Synth(ctx, rand);
      const master = ctx.createGain();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = COMPRESSOR.threshold;
      comp.knee.value = COMPRESSOR.knee;
      comp.ratio.value = COMPRESSOR.ratio;
      comp.attack.value = COMPRESSOR.attack;
      comp.release.value = COMPRESSOR.release;
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      master.connect(comp);
      comp.connect(ctx.destination);
      comp.connect(analyser);

      const mix = ctx.createGain();
      mix.connect(master);
      const reverb = ctx.createConvolver();
      reverb.buffer = synth.impulse(REVERB.seconds, REVERB.decay);
      reverb.connect(mix);
      const bus = (send: number): GainNode => {
        const g = ctx.createGain();
        g.connect(mix);
        const s = ctx.createGain();
        s.gain.value = send;
        g.connect(s);
        s.connect(reverb);
        return g;
      };
      const buses = { music: bus(REVERB.musicSend), sfx: bus(REVERB.sfxSend), crowd: bus(REVERB.crowdSend) };

      compiled ??= Object.fromEntries((Object.keys(SONGS) as TrackId[]).map((id) => [id, compileSong(SONGS[id])])) as Record<TrackId, CompiledSong>;
      const player = new MusicPlayer(synth, buses.music, compiled);
      const crowd = new Crowd(synth, buses.crowd, rand);
      graph = { ctx, synth, master, buses, analyser, player, crowd };
      applyVolumes();
      ctx.onstatechange = () => {
        if (ctx.state === 'running') flushPending();
      };
      armResume(ctx);
      return graph;
    } catch (e) {
      warnOnce(e);
      graph = null;
      return null;
    }
  }

  /** iOS can suspend the context again (a call, the lock button): any later tap revives it. */
  function armResume(ctx: AudioContext): void {
    if (typeof document === 'undefined') return;
    const revive = (): void => {
      if (ctx.state !== 'running') void ctx.resume().catch(() => undefined);
    };
    for (const ev of ['pointerdown', 'touchend', 'keydown', 'click']) document.addEventListener(ev, revive, { passive: true });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') revive();
    });
  }

  function isRunning(): boolean {
    return unlockedOnce && graph !== null && graph.ctx.state === 'running';
  }

  function flushPending(): void {
    if (!graph || !isRunning()) return;
    if (pendingMusic) {
      const p = pendingMusic;
      pendingMusic = null;
      startMusic(p.track, p.loop, p.fadeInMs);
    }
    if (crowdLevel >= 0) graph.crowd.setLevel(crowdLevel);
  }

  function startMusic(track: TrackId, loop?: boolean, fadeInMs?: number): void {
    if (!graph) return;
    const shouldLoop = loop ?? SONGS[track].loops;
    graph.player.play(track, shouldLoop, fadeInMs ?? 0);
  }

  const api: AudioEngine = {
    async unlock(): Promise<void> {
      const g = build();
      if (!g) return;
      const { ctx } = g;
      try {
        // A one-sample silent buffer, started synchronously inside the tap, is what
        // makes iOS Safari treat the page as allowed to make sound.
        const src = ctx.createBufferSource();
        src.buffer = ctx.createBuffer(1, 1, 22050);
        src.connect(ctx.destination);
        src.start(0);
      } catch (e) {
        warnOnce(e);
      }
      if (ctx.state !== 'running') {
        try {
          // On iOS the promise may never settle if the tap was not a real gesture.
          await Promise.race([ctx.resume(), new Promise<void>((r) => setTimeout(r, UNLOCK_TIMEOUT_MS))]);
        } catch (e) {
          warnOnce(e);
        }
      }
      unlockedOnce = true;
      applyVolumes();
      flushPending();
    },

    get unlocked(): boolean {
      return isRunning();
    },

    get musicTrack(): TrackId | null {
      return graph?.player.playing ?? null;
    },

    playMusic(track, opts): void {
      try {
        if (!isRunning()) {
          pendingMusic = { track, ...opts };
          return;
        }
        startMusic(track, opts?.loop, opts?.fadeInMs);
      } catch (e) {
        warnOnce(e);
      }
    },

    stopMusic(fadeOutMs): void {
      pendingMusic = null;
      try {
        graph?.player.stop(fadeOutMs ?? 400);
      } catch (e) {
        warnOnce(e);
      }
    },

    sfx(id, opts): void {
      if (!isRunning() || !graph) return;
      const def = SFX[id];
      if (!def) return;
      try {
        const now = graph.ctx.currentTime;
        const last = lastPlayed.get(id);
        if (last !== undefined && now - last < def.gap) return;
        lastPlayed.set(id, now);
        while (recent.length > 0 && now - recent[0]! > 0.1) recent.shift();
        if (recent.length >= MAX_SFX_PER_100MS) return;
        recent.push(now);

        const vol = clamp(opts?.volume ?? 1, 0, 2);
        const jitter = def.vary > 0 ? 1 + (rand() * 2 - 1) * def.vary : 1;
        const p = clamp(opts?.pitch ?? 1, 0.25, 4) * jitter;
        let out: AudioNode = graph.buses.sfx;
        const pan = clamp(opts?.pan ?? 0, -1, 1);
        if (pan !== 0 && graph.ctx.createStereoPanner) {
          const panner = graph.ctx.createStereoPanner();
          panner.pan.value = pan;
          panner.connect(graph.buses.sfx);
          out = panner;
        }
        def.play({ s: graph.synth, out, t: now + 0.005, vol, p, rand });
      } catch (e) {
        warnOnce(e);
      }
    },

    setCrowd(level): void {
      crowdLevel = Number.isFinite(level) ? (level < 0 ? -1 : clamp(level, 0, 1)) : -1;
      if (!isRunning() || !graph) return;
      try {
        graph.crowd.setLevel(crowdLevel);
      } catch (e) {
        warnOnce(e);
      }
    },

    crowd(cue: CrowdCue, intensity): void {
      if (!isRunning() || !graph) return;
      try {
        graph.crowd.cue(cue, intensity ?? 1);
      } catch (e) {
        warnOnce(e);
      }
    },

    setVolumes(v): void {
      for (const k of ['master', 'music', 'sfx', 'crowd'] as const) {
        const x = v[k];
        if (x !== undefined && Number.isFinite(x)) volumes[k] = clamp(x, 0, 1);
      }
      applyVolumes();
    },

    level(): number {
      if (!graph || !isRunning()) return 0;
      graph.analyser.getFloatTimeDomainData(loudness);
      let sum = 0;
      for (const x of loudness) sum += x * x;
      return clamp(Math.sqrt(sum / loudness.length) * 3, 0, 1);
    },
  };
  return api;
}
