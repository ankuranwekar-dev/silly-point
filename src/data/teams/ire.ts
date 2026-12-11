import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Cormac Brannigan', 'b', 'R', 66, '', '0tgnaah'],
  ['Eoin Culhane', 'b', 'L', 64, '', '0cgnsah'],
  ['Ruairi McGonigle', 'b', 'R', 68, '', '0tdsath'],
  ['Darragh Fennelly', 'b', 'R', 64, '', '0wgnaah'],
  ['Colm Tierney', 'k', 'R', 60, '', '0tdnaac'],
  ['Fergal Hanlon', 'a', 'R', 58, 'M60', '0tgmath'],
  ['Niall Costigan', 'a', 'L', 56, 'FM62L', '0cdnaah'],
  ['Padraig Gilsenan', 'w', 'R', 30, 'M66', '0tgnsah'],
  ['Conor Loughrey', 'w', 'R', 28, 'FM70', '0mgmath'],
  ['Seamus Kirwan', 'w', 'R', 24, 'M64', '0tdbath'],
  ['Ronan Cullinane', 'w', 'R', 22, 'OS56', '0cdnsac'],
  ['Tadhg Kavanagh', 'b', 'R', 58, '', '0tgnaah'],
  ['Brendan Rowan', 'k', 'R', 52, '', '0tdnsah'],
  ['Oisin Mulcahy', 'a', 'L', 54, 'M56', '0wgnaah'],
  ['Cathal Brennock', 'w', 'R', 26, 'FM64', '0tdnath'],
  ['Eamon Quirke', 'w', 'L', 24, 'LO52', '0cgnsah'],
];

export const IRE: TeamEntry = {
  id: 'IRE', name: 'Ireland', code: 'IRE',
  colours: { primary: '#17a34a', secondary: '#0d3b66', accent: '#ffffff' },
  kits: {
    oneDay: { shirt: '#17a34a', shirtAlt: '#f4f4f4', trousers: '#0d3b66', trim: '#0d3b66', cap: '#0d3b66', helmet: '#17a34a', text: '#ffffff', pattern: 'halves' },
    test: whites('#17a34a', '#0d3b66'),
  },
  altOneDay: { shirt: '#f4f4f4', shirtAlt: '#17a34a', trousers: '#0d3b66', trim: '#17a34a', cap: '#0d3b66', helmet: '#0d3b66', text: '#0d3b66', pattern: 'sidePanels' },
  squad: buildSquad({ teamId: 'IRE', lift: -6, spinSkew: -1, aggression: 0.5 }, ROWS),
  homeGroundId: 'IRE-ground',
  style: { spinBias: 0.3, batAggression: 0.5 },
};
