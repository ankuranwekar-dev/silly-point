import { SCREEN_H, SCREEN_W } from '../core/constants';
import type { Action } from '../core/types';
import type { GameContext } from './context';
import { createDebug } from './debug';
import { createSafeAreaProbe } from './domutil';
import { createHaptics } from './haptics';
import { buildKeyMap, createInput, handleKey, pollGamepad } from './input';
import { computeLayout } from './layout';
import type { Layout } from './layout';
import { createLoop } from './loop';
import { blit, drawTouchControls } from './presenter';
import { createRenderer } from './renderer';
import type { Scene } from './scene';
import { createSceneManager } from './scene';
import { createSettingsStore } from './settings';
import { createStorage } from './storage';
import type { BackingStore } from './storage';
import { createTouchController } from './touch';
import type { TouchGeometry, TouchLayout } from './touchgeom';
import { DEFAULT_TOUCH_LAYOUT, computeTouchGeometry, hitTest } from './touchgeom';

export interface GameOptions {
  /** First scene to show. */
  scene?: Scene;
  /** Force the debug overlay on/off; defaults to `?debug` in the URL. */
  debug?: boolean;
  /** Storage backing for tests; defaults to localStorage. */
  backing?: BackingStore | null;
}

const isFormTarget = (t: EventTarget | null): boolean =>
  t instanceof HTMLElement && ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName);

export function createGame(canvas: HTMLCanvasElement, options: GameOptions = {}): GameContext {
  const debugOn = options.debug ?? new URLSearchParams(location.search).has('debug');
  const storage = createStorage(options.backing);
  const settings = createSettingsStore(storage);
  const haptics = createHaptics(settings);
  const debug = createDebug(debugOn);
  const input = createInput(() => settings.get().inputLagMs);
  const readInsets = createSafeAreaProbe();

  const buffer = document.createElement('canvas');
  buffer.width = SCREEN_W;
  buffer.height = SCREEN_H;
  const renderer = createRenderer(buffer.getContext('2d')!, SCREEN_W, SCREEN_H);
  const pres = canvas.getContext('2d')!;

  canvas.style.cssText = 'position:fixed;left:0;top:0;width:100%;height:100%;display:block;touch-action:none;outline:none';

  let keyMap = buildKeyMap(settings.get().keys);
  settings.subscribe((s) => { keyMap = buildKeyMap(s.keys); });

  let layout: Layout = computeLayout(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, readInsets());
  let layoutTouch = false;
  let touchLayout: TouchLayout = DEFAULT_TOUCH_LAYOUT;
  let geom: TouchGeometry = computeTouchGeometry(layout, touchLayout);
  const touch = createTouchController(input, () => geom);
  let autoShow = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
  let dpadPtr: { id: number; x: number; y: number } | null = null;

  const touchVisible = (): boolean => {
    const m = settings.get().touchControls;
    return m === 'always' || (m === 'auto' && autoShow);
  };

  const relayout = (): void => {
    layoutTouch = touchVisible();
    layout = computeLayout(window.innerWidth, window.innerHeight, window.devicePixelRatio || 1, readInsets(), layoutTouch);
    canvas.width = layout.deviceWidth;
    canvas.height = layout.deviceHeight;
    geom = computeTouchGeometry(layout, touchLayout);
    touch.reset(performance.now());
    dpadPtr = null;
  };

  const gestureCbs: Array<() => void> = [];
  let gestured = false;
  const gesture = (): void => {
    if (gestured) return;
    gestured = true;
    for (const fn of gestureCbs.splice(0)) fn();
  };

  const visCbs = new Set<(hidden: boolean) => void>();

  const ctx: GameContext = {
    renderer, input, settings, storage, haptics, debug,
    get scenes() { return scenes; },
    get layout() { return layout; },
    get touchVisible() { return touchVisible(); },
    setTouchLayout(l) {
      touchLayout = l;
      geom = computeTouchGeometry(layout, touchLayout);
      touch.reset(performance.now());
      dpadPtr = null;
    },
    onFirstGesture(fn) { if (gestured) fn(); else gestureCbs.push(fn); },
    onVisibilityChange(fn) { visCbs.add(fn); return () => { visCbs.delete(fn); }; },
    start: () => loop.start(),
    stop: () => loop.stop(),
    destroy,
  };

  const scenes = createSceneManager(
    () => ctx,
    (s) => {
      debug.setScene(s ? s.name ?? s.constructor.name : '-');
      ctx.setTouchLayout(s?.touchLayout ?? DEFAULT_TOUCH_LAYOUT);
    },
  );
  input.onEvent((e) => debug.logInput(e));

  // ── DOM listeners ────────────────────────────────────────────────────────────
  const gamepadHeld = new Set<Action>();
  const pollPads = (): void => {
    if (typeof navigator.getGamepads !== 'function') return;
    const pad = Array.from(navigator.getGamepads()).find((p): p is Gamepad => !!p && p.mapping === 'standard');
    if (!pad) return;
    const before = gamepadHeld.size;
    pollGamepad(input, gamepadHeld, pad.buttons.map((b) => b.pressed), pad.axes, performance.now());
    if (gamepadHeld.size > before && settings.get().touchControls === 'auto') autoShow = false;
  };

  const onKey = (down: boolean) => (e: KeyboardEvent): void => {
    if (isFormTarget(e.target)) return;
    if (handleKey(input, keyMap, e, down)) {
      e.preventDefault();
      if (down && settings.get().touchControls === 'auto') autoShow = false;
      if (down) gesture();
    }
  };
  const keydown = onKey(true);
  const keyup = onKey(false);

  const localXY = (e: PointerEvent): { x: number; y: number } => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  const pdown = (e: PointerEvent): void => {
    e.preventDefault();
    if (e.pointerType !== 'mouse' && settings.get().touchControls === 'auto') autoShow = true;
    // The picture rescales when controls appear, so settle the layout before hit-testing.
    if (touchVisible() !== layoutTouch) relayout();
    if (!touchVisible()) return;
    const { x, y } = localXY(e);
    if (touch.down(e.pointerId, x, y, e.timeStamp)) {
      try { canvas.setPointerCapture(e.pointerId); } catch { /* not capturable */ }
      if (hitTest(geom, x, y)?.kind === 'dpad' && geom.dpad) dpadPtr = { id: e.pointerId, x: x - geom.dpad.cx, y: y - geom.dpad.cy };
    }
  };
  const pmove = (e: PointerEvent): void => {
    if (!touchVisible()) return;
    const { x, y } = localXY(e);
    touch.move(e.pointerId, x, y, e.timeStamp);
    if (dpadPtr?.id === e.pointerId && geom.dpad) dpadPtr = { id: e.pointerId, x: x - geom.dpad.cx, y: y - geom.dpad.cy };
  };
  const pup = (e: PointerEvent): void => {
    e.preventDefault();
    touch.up(e.pointerId, e.timeStamp);
    if (dpadPtr?.id === e.pointerId) dpadPtr = null;
    if (e.type === 'pointerup') gesture();
  };
  const blockDefault = (e: Event): void => { e.preventDefault(); };
  const blockTouchMove = (e: TouchEvent): void => { if (e.target === canvas) e.preventDefault(); };
  const onBlur = (): void => { input.releaseAll(performance.now()); touch.reset(performance.now()); };

  const onVis = (fn: (hidden: boolean) => void): (() => void) => {
    const h = (): void => {
      if (document.hidden) onBlur();
      fn(document.hidden);
      for (const cb of visCbs) cb(document.hidden);
    };
    document.addEventListener('visibilitychange', h);
    return () => document.removeEventListener('visibilitychange', h);
  };

  window.addEventListener('keydown', keydown);
  window.addEventListener('keyup', keyup);
  window.addEventListener('blur', onBlur);
  window.addEventListener('resize', relayout);
  window.addEventListener('orientationchange', relayout);
  canvas.addEventListener('pointerdown', pdown);
  canvas.addEventListener('pointermove', pmove);
  canvas.addEventListener('pointerup', pup);
  canvas.addEventListener('pointercancel', pup);
  canvas.addEventListener('contextmenu', blockDefault);
  canvas.addEventListener('selectstart', blockDefault);
  canvas.addEventListener('dblclick', blockDefault);
  document.addEventListener('gesturestart', blockDefault); // iOS pinch zoom
  document.addEventListener('touchmove', blockTouchMove, { passive: false });
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(relayout) : null;
  ro?.observe(document.documentElement);
  document.documentElement.style.overscrollBehavior = 'none';
  document.body.style.cssText += ';margin:0;overflow:hidden;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;';
  relayout();

  // ── Loop ────────────────────────────────────────────────────────────────────
  const loop = createLoop({
    update(dt) {
      input.advance();
      scenes.update(dt, input);
    },
    render(alpha, frameMs) {
      pollPads();
      if (touchVisible() !== layoutTouch) relayout();
      scenes.render(renderer, alpha);
      blit(pres, buffer, layout, settings.get().crt);
      if (touchVisible()) {
        drawTouchControls(pres, {
          geom, layout, isDown: (a) => input.held(a), dpadPointer: dpadPtr ? { dx: dpadPtr.x, dy: dpadPtr.y } : null,
        });
      }
      debug.frame(frameMs);
    },
    now: () => performance.now(),
    raf: (cb) => requestAnimationFrame(cb),
    caf: (id) => cancelAnimationFrame(id),
    onVisibility: onVis,
  });

  function destroy(): void {
    loop.stop();
    window.removeEventListener('keydown', keydown);
    window.removeEventListener('keyup', keyup);
    window.removeEventListener('blur', onBlur);
    window.removeEventListener('resize', relayout);
    window.removeEventListener('orientationchange', relayout);
    canvas.removeEventListener('pointerdown', pdown);
    canvas.removeEventListener('pointermove', pmove);
    canvas.removeEventListener('pointerup', pup);
    canvas.removeEventListener('pointercancel', pup);
    canvas.removeEventListener('contextmenu', blockDefault);
    canvas.removeEventListener('selectstart', blockDefault);
    canvas.removeEventListener('dblclick', blockDefault);
    document.removeEventListener('gesturestart', blockDefault);
    document.removeEventListener('touchmove', blockTouchMove);
    ro?.disconnect();
    debug.destroy();
  }

  if (options.scene) scenes.push(options.scene);
  return ctx;
}
