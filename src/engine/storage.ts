/** JSON storage that never throws. Falls back to an in-memory shadow if the backing store fails. */
export interface Storage2 {
  load<T>(key: string, fallback: T): T;
  /** Returns false if the write could not reach persistent storage. */
  save(key: string, value: unknown): boolean;
  remove(key: string): void;
}

export interface BackingStore {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function defaultBacking(): BackingStore | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null; // Safari private mode / blocked cookies can throw on access
  }
}

export function createStorage(backing: BackingStore | null = defaultBacking()): Storage2 {
  const shadow = new Map<string, string>();
  return {
    load<T>(key: string, fallback: T): T {
      let raw: string | null;
      try {
        raw = backing ? backing.getItem(key) : null;
      } catch {
        raw = null;
      }
      raw ??= shadow.get(key) ?? null;
      if (raw === null) return fallback;
      try {
        return JSON.parse(raw) as T;
      } catch {
        return fallback;
      }
    },
    save(key, value) {
      let text: string;
      try {
        text = JSON.stringify(value);
      } catch {
        return false;
      }
      if (text === undefined) return false;
      shadow.set(key, text);
      try {
        backing?.setItem(key, text);
        return backing !== null;
      } catch {
        return false; // quota exceeded etc.; the shadow keeps this session working
      }
    },
    remove(key) {
      shadow.delete(key);
      try {
        backing?.removeItem(key);
      } catch {
        /* ignore */
      }
    },
  };
}
