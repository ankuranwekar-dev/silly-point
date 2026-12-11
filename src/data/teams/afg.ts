import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Farid Wardak', 'b', 'R', 64, '', '2tkbaah'],
  ['Mirwais Sherzai', 'b', 'L', 62, '', '2cknsah'],
  ['Zalmai Durrani', 'b', 'R', 66, '', '1tkbath'],
  ['Najmuddin Safi', 'b', 'R', 62, '', '2wknaah'],
  ['Khalil Barakzai', 'k', 'R', 58, '', '1tkbsah'],
  ['Ghulam Sarwari', 'a', 'R', 58, 'LS64', '2cknaah'],
  ['Ismail Popalzai', 'a', 'L', 56, 'LW62', '2tkbath'],
  ['Wahid Zazai', 'w', 'R', 28, 'LS74', '1cknsac'],
  ['Amanullah Kuchi', 'w', 'L', 24, 'FM70L', '2tkbath'],
  ['Sadiq Niazi', 'w', 'R', 22, 'F76', '1cknath'],
  ['Rohullah Jalali', 'w', 'R', 20, 'OS64', '2tknsah'],
  ['Tamim Alokozay', 'b', 'R', 56, '', '2tkbaah'],
  ['Jawed Amiri', 'k', 'L', 50, '', '1cknsah'],
  ['Hamdard Faizi', 'a', 'R', 52, 'M54', '2wknaah'],
  ['Samiullah Tarakai', 'w', 'R', 26, 'FM62', '2tkbath'],
  ['Wali Mandozai', 'w', 'L', 24, 'LO58', '1cknsah'],
];

export const AFG: TeamEntry = {
  id: 'AFG', name: 'Afghanistan', code: 'AFG',
  colours: { primary: '#1d5fb5', secondary: '#c8102e', accent: '#101010' },
  kits: {
    oneDay: { shirt: '#1d5fb5', shirtAlt: '#c8102e', trousers: '#0e2f63', trim: '#ffffff', cap: '#0e2f63', helmet: '#0e2f63', text: '#ffffff', pattern: 'chevrons' },
    test: whites('#1a1a1a', '#c8102e'),
  },
  altOneDay: { shirt: '#eef0f4', shirtAlt: '#1d5fb5', trousers: '#0e2f63', trim: '#c8102e', cap: '#0e2f63', helmet: '#0e2f63', text: '#0e2f63', pattern: 'shoulderBands' },
  squad: buildSquad({ teamId: 'AFG', lift: -4, spinSkew: 1, aggression: 0.6 }, ROWS),
  homeGroundId: 'AFG-ground',
  style: { spinBias: 0.78, batAggression: 0.6 },
};
