import type { Insets } from './layout';

/** Reads env(safe-area-inset-*) through a hidden probe element's computed padding. */
export function createSafeAreaProbe(): () => Insets {
  const probe = document.createElement('div');
  probe.style.cssText = [
    'position:fixed', 'left:0', 'top:0', 'width:0', 'height:0', 'visibility:hidden', 'pointer-events:none',
    'padding-top:env(safe-area-inset-top,0px)', 'padding-right:env(safe-area-inset-right,0px)',
    'padding-bottom:env(safe-area-inset-bottom,0px)', 'padding-left:env(safe-area-inset-left,0px)',
  ].join(';');
  document.body.appendChild(probe);
  return () => {
    const cs = getComputedStyle(probe);
    const px = (v: string): number => Number.parseFloat(v) || 0;
    return { top: px(cs.paddingTop), right: px(cs.paddingRight), bottom: px(cs.paddingBottom), left: px(cs.paddingLeft) };
  };
}
