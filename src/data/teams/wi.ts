import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Delroy Bascombe', 'b', 'R', 70, '', '5cknath'],
  ['Devendra Ramkissoon', 'b', 'L', 70, '', '3tkmaah', 'Ramkissoon'],
  ['Jerome Skerritt', 'b', 'R', 72, '', '5ukbaac'],
  ['Orlando Gittens', 'b', 'R', 68, '', '4cknsah'],
  ['Shawn Latchman', 'k', 'R', 62, '', '5tknaah'],
  ['Navin Ramcharan', 'a', 'L', 60, 'LO62', '3cknaah'],
  ['Daren Alleyne', 'a', 'R', 60, 'FM66', '4tkmath'],
  ['Corey Trotman', 'w', 'R', 28, 'F84', '5cknath'],
  ['Akil Bynoe', 'w', 'L', 26, 'F80L', '5cknsth'],
  ['Leon Corbin', 'w', 'R', 22, 'FM74', '4ukbsah'],
  ['Sunil Mahabir', 'w', 'R', 20, 'OS68', '3tknsac'],
  ['Tyrone Beckles', 'b', 'R', 62, '', '5cknaah'],
  ['Jevon Lashley', 'k', 'L', 54, '', '4cknsah'],
  ['Shervon Cato', 'a', 'R', 56, 'M56', '5tkmaah'],
  ['Nehemiah Quashie', 'w', 'R', 26, 'F76', '5cknath'],
  ['Anil Boodram', 'w', 'L', 24, 'LO58', '3tknsah'],
];

export const WI: TeamEntry = {
  id: 'WI', name: 'West Indies', code: 'WI',
  colours: { primary: '#7a1f3d', secondary: '#f2b705', accent: '#ffffff' },
  kits: {
    oneDay: { shirt: '#7a1f3d', shirtAlt: '#f2b705', trousers: '#7a1f3d', trim: '#f2b705', cap: '#7a1f3d', helmet: '#7a1f3d', text: '#ffffff', pattern: 'sidePanels' },
    test: whites('#7a1f3d', '#f2b705'),
  },
  altOneDay: { shirt: '#f3f1ea', shirtAlt: '#7a1f3d', trousers: '#7a1f3d', trim: '#f2b705', cap: '#7a1f3d', helmet: '#7a1f3d', text: '#7a1f3d', pattern: 'pinstripes' },
  squad: buildSquad({ teamId: 'WI', lift: -2, spinSkew: -1, aggression: 0.72 }, ROWS),
  homeGroundId: 'WI-ground',
  style: { spinBias: 0.25, batAggression: 0.72 },
};
