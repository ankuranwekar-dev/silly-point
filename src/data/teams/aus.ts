import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Cameron Tulloch', 'b', 'R', 76, '', '1tdnaah'],
  ['Jarrod Pellegrini', 'b', 'L', 74, '', '1ckssth'],
  ['Dimitri Kostopoulos', 'b', 'R', 78, '', '1ukmaah', 'Kostopoulos'],
  ['Nathan Greaves', 'b', 'R', 72, '', '0tyssah'],
  ['Hamish Corbould', 'k', 'R', 66, '', '0wdnaac'],
  ['Brodie Hanrahan', 'a', 'L', 64, 'M60', '0tgnaah'],
  ['Tyson Wetherall', 'a', 'R', 62, 'FM68', '1mdmath'],
  ['Jonah Maddock', 'w', 'R', 30, 'F80', '0tnnath'],
  ['Dylan Hoang', 'w', 'L', 26, 'F84L', '2cknsah'],
  ['Cooper Strachan', 'w', 'R', 22, 'F88', '0wyssth'],
  ['Sanjay Nadarajah', 'w', 'R', 20, 'LS68', '3tknsac'],
  ['Riley Ashdown', 'b', 'R', 66, '', '0tdnaah'],
  ['Ben Kowalski', 'k', 'L', 56, '', '0cdnaah'],
  ['Corey Thackray', 'a', 'R', 56, 'FM62', '1tdsaah'],
  ['Jordan Fitzherbert', 'w', 'L', 28, 'FM74L', '0tgnath'],
  ['Aaron Paleologos', 'w', 'R', 25, 'OS60', '1ukbatc'],
];

export const AUS: TeamEntry = {
  id: 'AUS', name: 'Australia', code: 'AUS',
  colours: { primary: '#f5c400', secondary: '#0b6b3a', accent: '#ffffff' },
  kits: {
    oneDay: { shirt: '#f5c400', shirtAlt: '#0b6b3a', trousers: '#0b6b3a', trim: '#0b6b3a', cap: '#0b6b3a', helmet: '#0b6b3a', text: '#0b4a28', pattern: 'shoulderBands' },
    test: whites('#0b5d30', '#f5c400'),
  },
  altOneDay: { shirt: '#11224d', shirtAlt: '#f5c400', trousers: '#11224d', trim: '#f5c400', cap: '#f5c400', helmet: '#11224d', text: '#ffffff', pattern: 'sidePanels' },
  squad: buildSquad({ teamId: 'AUS', lift: 0, spinSkew: -1, aggression: 0.65 }, ROWS),
  homeGroundId: 'AUS-ground',
  style: { spinBias: 0.2, batAggression: 0.65 },
};
