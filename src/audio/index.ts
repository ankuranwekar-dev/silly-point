/** Public surface of the audio module. Other code imports only from here. */
import type { CrowdCue, SfxId, TrackId } from '../core';
import { CROWD_CUE_SET } from './crowd';
import { SFX } from './sfx';
import { SONGS } from './songs';

export { createAudio } from './engine';
export type { AudioEngine } from './engine';
export type { AudioApi, CrowdCue, SfxId, TrackId } from '../core';

/** Every id the engine implements, in a stable order, for menus, labs and tests. */
export const TRACK_IDS = Object.keys(SONGS) as TrackId[];
export const SFX_IDS = Object.keys(SFX) as SfxId[];
export const CROWD_CUES = Object.keys(CROWD_CUE_SET) as CrowdCue[];
