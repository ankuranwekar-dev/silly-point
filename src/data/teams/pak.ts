import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Shahzaib Warraich', 'b', 'R', 70, '', '2tknsah'],
  ['Zeeshan Gondal', 'b', 'L', 68, '', '2cknath'],
  ['Asfandyar Mohmand', 'b', 'R', 72, '', '1tkbath'],
  ['Mansoor Lashari', 'b', 'R', 68, '', '3wknaah'],
  ['Waqas Cheema', 'k', 'R', 64, '', '2tkmaah'],
  ['Naveed Soomro', 'a', 'L', 62, 'LO62', '3cknsah'],
  ['Danish Kakar', 'a', 'R', 60, 'FM66', '1tdbath'],
  ['Hamza Rathore', 'w', 'R', 28, 'F86', '2cknath'],
  ['Sajid Orakzai', 'w', 'L', 24, 'F80L', '1mkmath'],
  ['Tahir Mirani', 'w', 'R', 22, 'LS70', '3tknsah'],
  ['Rehan Dogar', 'w', 'R', 20, 'OS66', '2ukbsac'],
  ['Adnan Baloch', 'b', 'R', 62, '', '3tknaah'],
  ['Fahad Sethi', 'k', 'L', 54, '', '2cknsah'],
  ['Salman Tarar', 'a', 'R', 56, 'M56', '2tkmaah'],
  ['Junaid Chaudhry', 'w', 'R', 26, 'F76', '2cknath'],
  ['Moiz Qureshi', 'w', 'L', 24, 'LW58', '2tknsah'],
];

export const PAK: TeamEntry = {
  id: 'PAK', name: 'Pakistan', code: 'PAK',
  colours: { primary: '#0b7a37', secondary: '#9bd23c', accent: '#ffffff' },
  kits: {
    oneDay: { shirt: '#0b7a37', shirtAlt: '#9bd23c', trousers: '#0a4f25', trim: '#9bd23c', cap: '#0a4f25', helmet: '#0b7a37', text: '#ffffff', pattern: 'sidePanels' },
    test: whites('#0a7a2f', '#9bd23c'),
  },
  altOneDay: { shirt: '#f2f2ee', shirtAlt: '#0b7a37', trousers: '#0a4f25', trim: '#0b7a37', cap: '#0a4f25', helmet: '#0a4f25', text: '#0a4f25', pattern: 'diagonalSash' },
  squad: buildSquad({ teamId: 'PAK', lift: 0, spinSkew: 0, aggression: 0.62 }, ROWS),
  homeGroundId: 'PAK-ground',
  style: { spinBias: 0.5, batAggression: 0.62 },
};
