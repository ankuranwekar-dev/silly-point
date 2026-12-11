import type { Row } from './build';
import { buildSquad } from './build';
import { whites } from './kit';
import type { TeamEntry } from './kit';

const ROWS: Row[] = [
  ['Hemi Tawhiri', 'b', 'R', 72, '', '2tknsah'],
  ['Josh Mallinder', 'b', 'L', 70, '', '0tdnaah'],
  ['Rawiri Paratene', 'b', 'R', 74, '', '2cknath'],
  ['Toby Ashworth', 'b', 'R', 68, '', '0tnnsah'],
  ['Ethan Delahunty', 'k', 'R', 64, '', '0wdsaah'],
  ['Penitani Faleolo', 'a', 'R', 62, 'FM66', '3cknath'],
  ['Kieran Bellamy', 'a', 'L', 60, 'M60', '0tgnaah'],
  ['Nikau Rapana', 'w', 'R', 30, 'F82', '2cknath'],
  ['Brodie McAllister', 'w', 'L', 25, 'F84L', '0mdmsth', 'McAllister'],
  ['Hunter Pomare', 'w', 'R', 22, 'FM76', '2tknath'],
  ['Sione Toleafoa', 'w', 'L', 20, 'LO60', '4cknstc'],
  ['Luke Stanbridge', 'b', 'R', 64, '', '0tdnaah'],
  ['Caleb Marsden', 'k', 'L', 54, '', '0tnnsah'],
  ['Manaia Ngata', 'a', 'R', 56, 'M56', '2cknaah'],
  ['Declan Whitcombe', 'w', 'R', 28, 'F78', '0tyssth'],
  ['Rewi Tamihana', 'w', 'L', 24, 'LO58', '2tknsah'],
];

export const NZ: TeamEntry = {
  id: 'NZ', name: 'New Zealand', code: 'NZ',
  colours: { primary: '#141414', secondary: '#c5ccd6', accent: '#ffffff' },
  kits: {
    oneDay: { shirt: '#141414', shirtAlt: '#c5ccd6', trousers: '#141414', trim: '#c5ccd6', cap: '#141414', helmet: '#141414', text: '#ffffff', pattern: 'plain' },
    test: whites('#1a1a1a', '#c5ccd6'),
  },
  altOneDay: { shirt: '#d7dce4', shirtAlt: '#141414', trousers: '#141414', trim: '#141414', cap: '#141414', helmet: '#141414', text: '#141414', pattern: 'splash' },
  squad: buildSquad({ teamId: 'NZ', lift: 0, spinSkew: -1, aggression: 0.5 }, ROWS),
  homeGroundId: 'NZ-ground',
  style: { spinBias: 0.25, batAggression: 0.5 },
};
