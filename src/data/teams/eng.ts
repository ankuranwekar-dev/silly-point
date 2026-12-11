import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Oliver Hartshorne', 'b', 'R', 74, '', '0tdnaah'],
  ['Marcus Adeleke', 'b', 'L', 72, '', '5cknath'],
  ['Haroon Siddiqui', 'b', 'R', 72, '', '3tknaah'],
  ['Freddie Wetherby', 'b', 'R', 74, '', '0tyssth'],
  ['Callum Penrose', 'k', 'R', 66, '', '0wdnaah'],
  ['Rory Ainsworth', 'a', 'L', 64, 'M60', '0tgnaah'],
  ['Gareth Pinnock', 'a', 'R', 62, 'FM68', '0mdmaah'],
  ['Dominic Haldane', 'w', 'R', 30, 'F82', '0tdnath'],
  ['Jermaine Aldridge', 'w', 'R', 26, 'F84', '5cknsth'],
  ['Toby Cranston', 'w', 'L', 22, 'FM78L', '0wnnsth'],
  ['Kabir Ansari', 'w', 'R', 20, 'OS64', '3tknsac'],
  ['Edwin Stannard', 'b', 'R', 66, '', '0rdnaah'],
  ['Piers Lowther', 'k', 'R', 56, '', '0tdnsah'],
  ['Reuben Goodall', 'a', 'R', 56, 'M58', '0cgnath'],
  ['Ashton Vickery', 'w', 'R', 28, 'F78', '1tnnath'],
  ['Neil Holroyd', 'w', 'R', 24, 'LS58', '0tdsaah'],
];

export const ENG: TeamEntry = {
  id: 'ENG', name: 'England', code: 'ENG',
  colours: { primary: '#14285f', secondary: '#c8102e', accent: '#ffffff' },
  kits: {
    oneDay: { shirt: '#14285f', shirtAlt: '#c8102e', trousers: '#14285f', trim: '#c8102e', cap: '#14285f', helmet: '#14285f', text: '#ffffff', pattern: 'pinstripes' },
    test: whites('#14285f', '#c8102e'),
  },
  altOneDay: { shirt: '#e9ecf1', shirtAlt: '#14285f', trousers: '#14285f', trim: '#c8102e', cap: '#14285f', helmet: '#14285f', text: '#14285f', pattern: 'shoulderBands' },
  squad: buildSquad({ teamId: 'ENG', lift: 0, spinSkew: -1, aggression: 0.7 }, ROWS),
  homeGroundId: 'ENG-ground',
  style: { spinBias: 0.28, batAggression: 0.7 },
};
