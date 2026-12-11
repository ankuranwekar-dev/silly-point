import type { Debug } from './debug';
import type { Haptics } from './haptics';
import type { InputState, InputSystem } from './input';
import type { Layout } from './layout';
import type { Renderer } from './renderer';
import type { SceneManager } from './scene';
import type { SettingsStore } from './settings';
import type { Storage2 } from './storage';
import type { TouchLayout } from './touchgeom';

export interface GameContext {
  readonly renderer: Renderer;
  readonly input: InputState & Pick<InputSystem, 'onEvent'>;
  readonly settings: SettingsStore;
  readonly storage: Storage2;
  readonly scenes: SceneManager;
  readonly haptics: Haptics;
  readonly debug: Debug;
  /** Current screen fit; a fresh object after each resize. */
  readonly layout: Layout;
  /** Whether on-screen touch controls are showing now. */
  readonly touchVisible: boolean;
  setTouchLayout(layout: TouchLayout): void;
  /** Runs `fn` on the first user gesture (immediately if it already happened). Audio unlock hooks here. */
  onFirstGesture(fn: () => void): void;
  /** Called with true when the page is hidden, false when it returns. */
  onVisibilityChange(fn: (hidden: boolean) => void): () => void;
  start(): void;
  stop(): void;
  destroy(): void;
}
