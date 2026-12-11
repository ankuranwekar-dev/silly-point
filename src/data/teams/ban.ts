import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Mizanur Kabir', 'b', 'R', 66, '', '3tknsah'],
  ['Ashiqur Mollah', 'b', 'L', 64, '', '4cknath'],
  ['Raihan Sarkar', 'b', 'R', 68, '', '3tkmaah'],
  ['Mahbubur Talukdar', 'b', 'R', 62, '', '4tkbaah', 'Talukdar'],
  ['Rubel Mondal', 'k', 'R', 58, '', '4wknsah'],
  ['Jahid Sikder', 'a', 'L', 56, 'LO60', '3cknaah'],
  ['Aminul Biswas', 'a', 'R', 54, 'OS58', '4tkmaah'],
  ['Golam Rabbani', 'w', 'R', 30, 'FM68', '3cknsah'],
  ['Subir Dey', 'w', 'L', 24, 'LO70', '3tknsah'],
  ['Tarek Mia', 'w', 'R', 26, 'F76', '4cknath'],
  ['Zakir Khondokar', 'w', 'R', 20, 'LS64', '3tknsac'],
  ['Salauddin Bhuiyan', 'b', 'R', 58, '', '4tknaah', 'Bhuiyan'],
  ['Sumon Roy', 'k', 'L', 50, '', '3cknsah'],
  ['Alamgir Sheikh', 'a', 'R', 52, 'M54', '4tkmaah'],
  ['Shahed Akand', 'w', 'R', 26, 'FM64', '3tknath'],
  ['Jibon Das', 'w', 'L', 24, 'LO56', '3cknsah'],
];

export const BAN: TeamEntry = {
  id: 'BAN', name: 'Bangladesh', code: 'BAN',
  colours: { primary: '#006a4e', secondary: '#d62839', accent: '#ffffff' },
  kits: {
    oneDay: { shirt: '#006a4e', shirtAlt: '#d62839', trousers: '#004d3a', trim: '#d62839', cap: '#d62839', helmet: '#006a4e', text: '#ffffff', pattern: 'splash' },
    test: whites('#006a4e', '#d62839'),
  },
  altOneDay: { shirt: '#d62839', shirtAlt: '#006a4e', trousers: '#004d3a', trim: '#ffffff', cap: '#004d3a', helmet: '#004d3a', text: '#ffffff', pattern: 'shoulderBands' },
  squad: buildSquad({ teamId: 'BAN', lift: -7, spinSkew: 1, aggression: 0.5 }, ROWS),
  homeGroundId: 'BAN-ground',
  style: { spinBias: 0.72, batAggression: 0.5 },
};
