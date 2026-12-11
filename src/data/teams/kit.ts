import type { Hex, Kit, Team } from '../../core';

/** A team record plus the one-day alternative kit used when colours clash. */
export interface TeamEntry extends Team {
  altOneDay: Kit;
}

const CREAM: Hex = '#f4f1e6';

/** Test whites: cream everywhere, with the team's colours on cap, helmet, trim and text. */
export function whites(cap: Hex, trim: Hex, text: Hex = cap): Kit {
  return { shirt: CREAM, shirtAlt: CREAM, trousers: CREAM, trim, cap, helmet: cap, text, pattern: 'plain' };
}
