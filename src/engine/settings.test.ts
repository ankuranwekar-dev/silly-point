// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, STORAGE_KEYS } from '../core/constants';
import { createSettingsStore, mergeSettings } from './settings';
import type { BackingStore } from './storage';
import { createStorage } from './storage';

function memoryBacking(): BackingStore & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => { data.set(k, v); }, removeItem: (k) => { data.delete(k); } };
}

describe('settings', () => {
  it('deep merges stored partials over defaults', () => {
    const m = mergeSettings(DEFAULT_SETTINGS, { volume: { music: 0.1 }, crt: false, keys: { a: ['KeyJ'] } });
    expect(m.volume.music).toBe(0.1);
    expect(m.volume.master).toBe(DEFAULT_SETTINGS.volume.master);
    expect(m.crt).toBe(false);
    expect(m.keys.a).toEqual(['KeyJ']);
    expect(m.keys.b).toEqual(DEFAULT_SETTINGS.keys.b);
  });
  it('ignores junk of the wrong type or unknown keys', () => {
    const m = mergeSettings(DEFAULT_SETTINGS, { volume: 'loud', crt: 'yes', gameSpeed: NaN, bogus: 1, keys: { a: [1, 2] } });
    expect(m).toEqual(DEFAULT_SETTINGS);
    expect('bogus' in m).toBe(false);
  });
  it('persists updates and reloads them', () => {
    const backing = memoryBacking();
    const s1 = createSettingsStore(createStorage(backing));
    s1.update({ volume: { sfx: 0.2 }, haptics: false });
    expect(JSON.parse(backing.data.get(STORAGE_KEYS.settings)!).volume.sfx).toBe(0.2);
    const s2 = createSettingsStore(createStorage(backing));
    expect(s2.get().volume.sfx).toBe(0.2);
    expect(s2.get().haptics).toBe(false);
    expect(s2.get().volume.master).toBe(DEFAULT_SETTINGS.volume.master);
  });
  it('notifies subscribers and supports unsubscribe', () => {
    const s = createSettingsStore(createStorage(memoryBacking()));
    const seen: boolean[] = [];
    const off = s.subscribe((v) => seen.push(v.crt));
    s.update({ crt: false });
    off();
    s.update({ crt: true });
    expect(seen).toEqual([false]);
  });
  it('survives corrupt stored JSON', () => {
    const backing = memoryBacking();
    backing.data.set(STORAGE_KEYS.settings, '{not json');
    expect(createSettingsStore(createStorage(backing)).get()).toEqual(DEFAULT_SETTINGS);
  });
});

describe('storage failure safety', () => {
  const throwing: BackingStore = {
    getItem: () => { throw new Error('denied'); },
    setItem: () => { throw new Error('quota'); },
    removeItem: () => { throw new Error('denied'); },
  };
  it('never throws and keeps data in memory for the session', () => {
    const st = createStorage(throwing);
    expect(st.save('k', { a: 1 })).toBe(false);
    expect(st.load('k', null)).toEqual({ a: 1 });
    expect(st.load('missing', 7)).toBe(7);
    expect(() => st.remove('k')).not.toThrow();
  });
  it('works with no backing store at all', () => {
    const st = createStorage(null);
    expect(st.save('k', 1)).toBe(false);
    expect(st.load('k', 0)).toBe(1);
  });
  it('rejects unserialisable values quietly', () => {
    const st = createStorage(memoryBacking());
    const cyc: Record<string, unknown> = {};
    cyc.self = cyc;
    expect(st.save('c', cyc)).toBe(false);
  });
  it('falls back on corrupt JSON', () => {
    const b = memoryBacking();
    b.data.set('k', '{{');
    expect(createStorage(b).load('k', 'fb')).toBe('fb');
  });
});
