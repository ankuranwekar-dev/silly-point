import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Vikram Sandhu', 'b', 'R', 74, '', '2tkbath'],
  ['Omkar Kulkarni', 'b', 'L', 72, '', '3cknsah'],
  ['Karthik Venkatesan', 'b', 'R', 76, '', '4tknsah', 'Venkatesan'],
  ['Debashis Chatterjee', 'b', 'R', 72, '', '3ukmaah', 'Chatterjee'],
  ['Jithin Nair', 'k', 'R', 66, '', '4cknsah'],
  ['Pranav Desai', 'a', 'L', 64, 'LO68', '3tknaah'],
  ['Yogesh Shekhawat', 'a', 'R', 62, 'FM66', '2tkmath'],
  ['Srinivas Gollapudi', 'w', 'R', 30, 'OS76', '4cknsah', 'Gollapudi'],
  ['Jaideep Chauhan', 'w', 'R', 28, 'F82', '2cknath'],
  ['Bhaskar Iyer', 'w', 'R', 24, 'LS72', '3tkbsac'],
  ['Kunal Parikh', 'w', 'L', 22, 'LW70', '3wknsac'],
  ['Nikhil Joglekar', 'b', 'R', 66, '', '3tknaah'],
  ['Tanmay Bhandari', 'k', 'L', 56, '', '3cknsah'],
  ['Gaurav Bansal', 'a', 'R', 56, 'OS58', '3tkmaah'],
  ['Ankit Dhillon', 'w', 'L', 26, 'FM74L', '2cknath'],
  ['Vivek Pattanaik', 'w', 'R', 24, 'OS62', '4tknsah'],
];

export const IND: TeamEntry = {
  id: 'IND', name: 'India', code: 'IND',
  colours: { primary: '#35a0ff', secondary: '#ff8a1f', accent: '#ffffff' },
  kits: {
    oneDay: { shirt: '#35a0ff', shirtAlt: '#ff8a1f', trousers: '#1b4fa8', trim: '#ff8a1f', cap: '#1b4fa8', helmet: '#1b4fa8', text: '#06204a', pattern: 'diagonalSash' },
    test: whites('#2f8bf0', '#ff8a1f', '#1b4fa8'),
  },
  altOneDay: { shirt: '#ff8a1f', shirtAlt: '#1b4fa8', trousers: '#1b4fa8', trim: '#1b4fa8', cap: '#1b4fa8', helmet: '#1b4fa8', text: '#ffffff', pattern: 'halves' },
  squad: buildSquad({ teamId: 'IND', lift: 1, spinSkew: 1, aggression: 0.6 }, ROWS),
  homeGroundId: 'IND-ground',
  style: { spinBias: 0.7, batAggression: 0.6 },
};
