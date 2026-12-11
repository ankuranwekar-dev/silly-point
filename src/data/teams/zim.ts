import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Tapiwa Gwanzura', 'b', 'R', 66, '', '5cknath'],
  ['Simbarashe Matsika', 'b', 'L', 64, '', '5tknsah', 'S. Matsika'],
  ['Craig Wentzel', 'b', 'R', 68, '', '0tyssah'],
  ['Blessing Chikomba', 'b', 'R', 62, '', '5cknaah'],
  ['Nyasha Mlambo', 'k', 'R', 58, '', '4wknsah'],
  ['Kudzai Mushonga', 'a', 'R', 58, 'M58', '5tkbath'],
  ['Gift Nkomo', 'a', 'L', 56, 'FM62L', '4cknaah'],
  ['Tawanda Marufu', 'w', 'R', 30, 'FM68', '5cknath'],
  ['Themba Moyo', 'w', 'R', 26, 'M64', '5tknsah'],
  ['Dalubuhle Mpofu', 'w', 'L', 22, 'FM72L', '4cknsth'],
  ['Tendekai Rusike', 'w', 'R', 20, 'OS58', '5cknsac'],
  ['Ryan Truscott', 'b', 'R', 58, '', '0tdnaah'],
  ['Munyaradzi Chiweshe', 'k', 'R', 50, '', '5cknsah', 'Chiweshe'],
  ['Wellington Mhlanga', 'a', 'R', 54, 'M56', '5tknaah', 'Mhlanga'],
  ['Farai Zhuwao', 'w', 'R', 26, 'FM64', '5cknath'],
  ['Mandla Khumalo', 'w', 'L', 24, 'LO54', '4tknsah'],
];

export const ZIM: TeamEntry = {
  id: 'ZIM', name: 'Zimbabwe', code: 'ZIM',
  colours: { primary: '#d4252b', secondary: '#f5c400', accent: '#1b5e20' },
  kits: {
    oneDay: { shirt: '#d4252b', shirtAlt: '#f5c400', trousers: '#1b5e20', trim: '#f5c400', cap: '#1b5e20', helmet: '#d4252b', text: '#ffffff', pattern: 'shoulderBands' },
    test: whites('#d4252b', '#1b5e20'),
  },
  altOneDay: { shirt: '#f5f5ef', shirtAlt: '#d4252b', trousers: '#1b5e20', trim: '#d4252b', cap: '#1b5e20', helmet: '#1b5e20', text: '#1b5e20', pattern: 'chevrons' },
  squad: buildSquad({ teamId: 'ZIM', lift: -6, spinSkew: 0, aggression: 0.5 }, ROWS),
  homeGroundId: 'ZIM-ground',
  style: { spinBias: 0.35, batAggression: 0.5 },
};
