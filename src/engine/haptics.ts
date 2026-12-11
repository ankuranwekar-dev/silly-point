import type { SettingsStore } from './settings';

export interface Haptics { pulse(ms: number | number[]): void }

export function createHaptics(settings: SettingsStore): Haptics {
  return {
    pulse(ms) {
      if (!settings.get().haptics) return;
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') navigator.vibrate(ms);
      } catch {
        /* unsupported or blocked */
      }
    },
  };
}
