import { DEFAULT_SETTINGS, STORAGE_KEYS } from '../core/constants';
import type { Settings } from '../core/types';
import type { Storage2 } from './storage';

export type DeepPartial<T> = { [K in keyof T]?: T[K] extends readonly unknown[] ? T[K] : T[K] extends object ? DeepPartial<T[K]> : T[K] };

function isPlain(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/**
 * Deep merge of `patch` over `base`, keeping only keys that exist in base and whose
 * type matches. Stored data from an older or damaged save can never break the shape.
 */
function mergeValue(base: unknown, patch: unknown): unknown {
  if (isPlain(base)) {
    if (!isPlain(patch)) return base;
    const out: Record<string, unknown> = {};
    for (const k of Object.keys(base)) out[k] = k in patch ? mergeValue(base[k], patch[k]) : base[k];
    return out;
  }
  if (Array.isArray(base)) {
    return Array.isArray(patch) && patch.every((x) => typeof x === 'string') ? [...patch] : base;
  }
  if (typeof base === 'number') return typeof patch === 'number' && Number.isFinite(patch) ? patch : base;
  return typeof patch === typeof base ? patch : base;
}

export function mergeSettings(base: Settings, patch: unknown): Settings {
  return mergeValue(base, patch) as Settings;
}

export interface SettingsStore {
  get(): Settings;
  update(partial: DeepPartial<Settings>): void;
  subscribe(fn: (s: Settings) => void): () => void;
}

export function createSettingsStore(storage: Storage2): SettingsStore {
  let current = mergeSettings(DEFAULT_SETTINGS, storage.load<unknown>(STORAGE_KEYS.settings, null));
  const subs = new Set<(s: Settings) => void>();
  return {
    get: () => current,
    update(partial) {
      current = mergeSettings(current, partial);
      storage.save(STORAGE_KEYS.settings, current);
      for (const fn of [...subs]) fn(current);
    },
    subscribe(fn) {
      subs.add(fn);
      return () => { subs.delete(fn); };
    },
  };
}
