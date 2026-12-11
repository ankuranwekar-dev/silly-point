import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Pieter Rautenbach', 'b', 'R', 72, '', '0tnnsth'],
  ['Thabo Mdlalose', 'b', 'L', 72, '', '5cknsah'],
  ['Reshan Pillay', 'b', 'R', 74, '', '3tknaah'],
  ['Johan Strydom', 'b', 'R', 70, '', '0cdnsth'],
  ['Wian Oosthuizen', 'k', 'R', 66, '', '0tyssah', 'Oosthuizen'],
  ['Sipho Gcaba', 'a', 'L', 64, 'FM66L', '5ckmath'],
  ['Duncan Fairbairn', 'a', 'R', 62, 'M62', '0tgnaah'],
  ['Mpho Khanyile', 'w', 'R', 30, 'F86', '5cknath'],
  ['Ruan Venter', 'w', 'R', 26, 'F82', '0wyssth'],
  ['Lungelo Mabuza', 'w', 'L', 22, 'F80L', '4cknsth'],
  ['Imraan Cassim', 'w', 'R', 20, 'LS66', '3ukbsac'],
  ['Brendan Hartley', 'b', 'R', 66, '', '0tdnaah'],
  ['Zander Louw', 'k', 'L', 56, '', '0cdnsah'],
  ['Karabo Mokoena', 'a', 'R', 56, 'M58', '4tknaah'],
  ['Dewald Prinsloo', 'w', 'R', 28, 'FM74', '0mnmath'],
  ['Anele Ngcobo', 'w', 'L', 24, 'LO62', '5cknsah'],
];

export const SA: TeamEntry = {
  id: 'SA', name: 'South Africa', code: 'SA',
  colours: { primary: '#0d4f3c', secondary: '#f2b900', accent: '#ffffff' },
  kits: {
    oneDay: { shirt: '#0d4f3c', shirtAlt: '#f2b900', trousers: '#0d4f3c', trim: '#f2b900', cap: '#0d4f3c', helmet: '#0d4f3c', text: '#ffffff', pattern: 'chevrons' },
    test: whites('#f2b900', '#0d4f3c', '#0d4f3c'),
  },
  altOneDay: { shirt: '#f2b900', shirtAlt: '#0d4f3c', trousers: '#0d4f3c', trim: '#0d4f3c', cap: '#0d4f3c', helmet: '#0d4f3c', text: '#0d3a2b', pattern: 'diagonalSash' },
  squad: buildSquad({ teamId: 'SA', lift: 1, spinSkew: -1, aggression: 0.62 }, ROWS),
  homeGroundId: 'SA-ground',
  style: { spinBias: 0.15, batAggression: 0.62 },
};
