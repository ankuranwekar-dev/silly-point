/** Tunable numbers for the audio engine, in one place. */

/** Defaults until the game calls setVolumes. */
export const DEFAULT_VOLUMES = { master: 0.8, music: 0.7, sfx: 0.9, crowd: 0.7 };

/** Fixed per-bus trims so that volume 1 on every slider is a balanced mix. */
export const BUS_TRIM = { music: 0.5, sfx: 0.55, crowd: 1.6 };

/** Sends into the shared stadium reverb. */
export const REVERB = { seconds: 1.8, decay: 3, sfxSend: 0.1, crowdSend: 0.28, musicSend: 0.05 };

export const COMPRESSOR = { threshold: -14, knee: 8, ratio: 12, attack: 0.003, release: 0.18 };

export const SEQUENCER = {
  /** How often the scheduler wakes up, in ms. */
  tickMs: 25,
  /** How far ahead of the clock notes are handed to Web Audio, in seconds. */
  lookahead: 0.12,
  /** Quiet gap before the first note, so it is never scheduled in the past. */
  startDelay: 0.06,
  /** Smallest fade in or out, to avoid clicks. */
  minFade: 0.015,
  defaultFadeOutMs: 400,
};

/** Seconds the unlock waits for resume() before giving up (iOS may never answer). */
export const UNLOCK_TIMEOUT_MS = 1500;

/** At most this many one-shot effects may start in a rolling 100 ms. */
export const MAX_SFX_PER_100MS = 14;
