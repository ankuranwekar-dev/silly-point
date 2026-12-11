import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Chamara Ekanayake', 'b', 'R', 68, '', '3tknsah'],
  ['Lahiru Abeywickrama', 'b', 'L', 66, '', '3cknatc', 'Abeywickrama'],
  ['Nishan Kodithuwakku', 'b', 'R', 70, '', '4tkmaah', 'Kodithuwakku'],
  ['Ruwan Jayaweera', 'b', 'R', 66, '', '3wknsah'],
  ['Sachith Bandaranaike', 'k', 'R', 62, '', '3tknaah', 'Bandaranaike'],
  ['Suren Thavarajah', 'a', 'L', 60, 'LO64', '4uknaah'],
  ['Pramod Liyanage', 'a', 'R', 58, 'OS62', '3tkmaah'],
  ['Ishan Weerasinghe', 'w', 'R', 30, 'LS74', '3cknsac'],
  ['Dilruk Seneviratne', 'w', 'R', 26, 'OS72', '4tknsah', 'Seneviratne'],
  ['Mayuran Selvarajah', 'w', 'R', 24, 'FM72', '4cknath', 'Selvarajah'],
  ['Tharindu Amarasiri', 'w', 'L', 22, 'FM70L', '3tknsah'],
  ['Hasitha Jayasundara', 'b', 'R', 62, '', '3tkbaah', 'Jayasundara'],
  ['Ravindu Gamage', 'k', 'L', 52, '', '3cknsah'],
  ['Chathura Dahanayake', 'a', 'R', 54, 'M56', '3tknaah', 'Dahanayake'],
  ['Pasan Rajakaruna', 'w', 'R', 26, 'F74', '3cknath'],
  ['Mithun Ranasinghe', 'w', 'R', 24, 'LS60', '4tknsah'],
];

export const SL: TeamEntry = {
  id: 'SL', name: 'Sri Lanka', code: 'SL',
  colours: { primary: '#1e3a8a', secondary: '#ffd100', accent: '#ffffff' },
  kits: {
    oneDay: { shirt: '#1e3a8a', shirtAlt: '#ffd100', trousers: '#1e3a8a', trim: '#ffd100', cap: '#ffd100', helmet: '#1e3a8a', text: '#ffffff', pattern: 'splash' },
    test: whites('#1e3a8a', '#ffd100'),
  },
  altOneDay: { shirt: '#f6f6ee', shirtAlt: '#1e3a8a', trousers: '#1e3a8a', trim: '#ffd100', cap: '#1e3a8a', helmet: '#1e3a8a', text: '#1e3a8a', pattern: 'chevrons' },
  squad: buildSquad({ teamId: 'SL', lift: -2, spinSkew: 1, aggression: 0.55 }, ROWS),
  homeGroundId: 'SL-ground',
  style: { spinBias: 0.7, batAggression: 0.55 },
};
