/**
 * Plays a compiled song through Web Audio. Lookahead scheduling: a 25 ms timer asks the
 * pure scheduler which notes start in the next ~120 ms and hands them to Web Audio with
 * exact start times, so timing never depends on the timer's jitter.
 */
import type { TrackId } from '../core';
import type { CompiledSong } from './schedule';
import { scheduleWindow, songFinished } from './schedule';
import type { Synth } from './synth';
import { DRUM_NAMES } from './format';
import { clamp, midiToHz } from './dsp';
import { SEQUENCER } from './tuning';

interface Active {
  id: TrackId;
  song: CompiledSong;
  loop: boolean;
  startTime: number;
  /** Song time up to which notes have been handed over. */
  scheduledTo: number;
  gain: GainNode;
  channels: AudioNode[];
  lastNote: number[];
  timer: ReturnType<typeof setInterval> | null;
}

export class MusicPlayer {
  private active: Active | null = null;

  constructor(
    private readonly synth: Synth,
    private readonly bus: AudioNode,
    private readonly songs: Record<TrackId, CompiledSong>,
  ) {}

  get playing(): TrackId | null {
    return this.active?.id ?? null;
  }

  play(id: TrackId, loop: boolean, fadeInMs: number): void {
    const { ctx } = this.synth;
    if (this.active) this.fadeAndDrop(this.active, 0.25);
    const song = this.songs[id];
    const now = ctx.currentTime;
    const gain = ctx.createGain();
    const fade = Math.max(fadeInMs / 1000, SEQUENCER.minFade);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(1, now + fade);
    gain.connect(this.bus);
    const channels = song.song.channels.map((c) => {
      const g = ctx.createGain();
      g.gain.value = c.vol;
      if (ctx.createStereoPanner && c.pan !== 0) {
        const p = ctx.createStereoPanner();
        p.pan.value = clamp(c.pan, -1, 1);
        g.connect(p);
        p.connect(gain);
      } else {
        g.connect(gain);
      }
      return g;
    });
    const a: Active = {
      id, song, loop, gain, channels,
      startTime: now + SEQUENCER.startDelay,
      scheduledTo: 0,
      lastNote: song.song.channels.map(() => 0),
      timer: null,
    };
    this.active = a;
    this.tick(a);
    a.timer = setInterval(() => this.tick(a), SEQUENCER.tickMs);
  }

  stop(fadeOutMs: number): void {
    if (!this.active) return;
    this.fadeAndDrop(this.active, Math.max(fadeOutMs, 0) / 1000);
    this.active = null;
  }

  private fadeAndDrop(a: Active, seconds: number): void {
    if (a.timer !== null) clearInterval(a.timer);
    a.timer = null;
    const { ctx } = this.synth;
    const now = ctx.currentTime;
    const fade = Math.max(seconds, SEQUENCER.minFade);
    a.gain.gain.cancelScheduledValues(now);
    a.gain.gain.setValueAtTime(Math.max(a.gain.gain.value, 0.0001), now);
    a.gain.gain.linearRampToValueAtTime(0.0001, now + fade);
    if (this.active === a) this.active = null;
    setTimeout(() => a.gain.disconnect(), (fade + 0.2) * 1000);
  }

  private tick(a: Active): void {
    if (this.active !== a) return;
    const { ctx } = this.synth;
    const now = ctx.currentTime;
    const until = now - a.startTime + SEQUENCER.lookahead;
    const events = scheduleWindow(a.song, a.loop, a.scheduledTo, until);
    a.scheduledTo = Math.max(until, a.scheduledTo);
    for (const ev of events) {
      const t = a.startTime + ev.time;
      // A tab that was throttled can leave us behind; skip what is already over.
      if (t < now - 0.03) continue;
      this.playEvent(a, ev, Math.max(t, now));
    }
    if (!a.loop && songFinished(a.song, a.scheduledTo)) {
      if (a.timer !== null) clearInterval(a.timer);
      a.timer = null;
      // Let the last notes ring out, then free the nodes.
      setTimeout(() => {
        if (this.active === a) this.active = null;
        a.gain.disconnect();
      }, 4000);
    }
  }

  private playEvent(a: Active, ev: ReturnType<typeof scheduleWindow>[number], t: number): void {
    const def = a.song.song.instruments[ev.inst];
    const out = a.channels[ev.channel];
    if (!def || !out) return;
    if (def.kind === 'kit') {
      for (const n of ev.notes) {
        const drum = DRUM_NAMES[n];
        if (drum) this.synth.playDrum(drum, out, t, def.gain * ev.vol);
      }
      return;
    }
    const prev = a.lastNote[ev.channel] ?? 0;
    for (const n of ev.notes) {
      this.synth.playNote(def, out, {
        t, freq: midiToHz(n), dur: ev.duration, vol: ev.vol,
        ...(ev.fx ? { fx: ev.fx } : {}),
        ...(prev > 0 ? { slideFrom: midiToHz(prev) } : {}),
      });
    }
    a.lastNote[ev.channel] = ev.notes[ev.notes.length - 1] ?? prev;
  }
}
