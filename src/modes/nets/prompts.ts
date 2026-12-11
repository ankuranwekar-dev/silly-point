/** How-to-play lines for the nets, worded for whichever input the player is using. */
import type { Action, Settings } from '../../core';
import type { InputDevice } from '../../engine';
import type { Phase } from '../../game/delivery/director';

const PRETTY: Record<string, string> = {
  ArrowUp: 'UP', ArrowDown: 'DOWN', ArrowLeft: 'LEFT', ArrowRight: 'RIGHT', Space: 'SPACE', Escape: 'ESC', Enter: 'ENTER',
  Backspace: 'BKSP',
};

export function keyName(code: string): string {
  return PRETTY[code] ?? code.replace(/^Key/, '').replace(/^Digit/, '');
}

/** What to call a button in on-screen text: the touch label, or the first mapped key. */
export function buttonName(a: Action, device: InputDevice, keys: Settings['keys']): string {
  if (device === 'touch') return a.toUpperCase();
  const first = keys[a]?.[0];
  return first ? keyName(first) : a.toUpperCase();
}

export function netsPrompt(phase: Phase, human: 'bat' | 'bowl', device: InputDevice, keys: Settings['keys']): string | null {
  const A = buttonName('a', device, keys);
  const B = buttonName('b', device, keys);
  const C = buttonName('c', device, keys);
  if (human === 'bat') {
    switch (phase) {
      case 'ready':
      case 'runUp': return `Hold a direction, press ${A} to drive, ${B} to loft, ${C} to defend`;
      case 'stride':
      case 'flight': return `Press as the ball reaches the bat. Do nothing to leave it`;
      default: return null;
    }
  }
  switch (phase) {
    case 'setup': return `D-pad: pitch marker.  ${B}: delivery.  ${C}: over/round.  ${A}: bowl!`;
    case 'runUp':
    case 'stride': return `Tap ${A} as the front foot lands (needle in the green)`;
    case 'flight': return null;
    default: return null;
  }
}
