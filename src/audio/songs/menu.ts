/**
 * menu: G major, 96 bpm, lazy swing. Electric piano comping under a soft triangle
 * lead; 20 bars (A, A with a new tune, B, A, B), about 50 seconds, loops.
 */
import { INSTRUMENTS } from './instruments';
import { DRUMS, SongBuilder, arpLine, bassLine, chordLine } from './compose';

const b = new SongBuilder({
  id: 'menu', bpm: 96, swing: 0.18, loops: true, instruments: INSTRUMENTS,
  channels: [
    { name: 'lead', inst: 'leadSoft', vol: 1, pan: 0.1 },
    { name: 'comp', inst: 'epiano', vol: 1, pan: -0.2 },
    { name: 'bass', inst: 'bassSoft', vol: 1, pan: 0 },
    { name: 'arp', inst: 'vibes', vol: 0.8, pan: 0.3 },
    { name: 'drums', inst: 'kit', vol: 0.8, pan: 0 },
  ],
});

const A = ['Gmaj7', 'Em7', 'Am7', 'D7'];
const B = ['Cmaj7', 'Bm7', 'Em7', 'D7'];

const tuneA = [
  'B4*3 D5*2 B4*3 A4*2 G4*2 . . . .',
  'G4*3 B4*2 E5*3 D5*2 B4*2 . . . .',
  'C5*3 E5*2 C5*3 B4*2 A4*2 . . . .',
  'A4*2 C5*2 D5*4 F#5*4 E5*2 . .',
];
const tuneA2 = [
  'D5*3 B4*2 G4*3 B4*2 D5*2 E5*2 . .',
  'E5*3 D5*2 B4*3 G4*2 B4*2 D5*2 . .',
  'C5*2 E5*2 A5*4 G5*2 E5*2 C5*4',
  'D5*3 C5*1 A4*4 F#4*4 A4*4',
];
const tuneB = [
  'G5*3 E5*2 C5*3 E5*2 G5*2 . . . .',
  'F#5*3 D5*2 B4*3 D5*2 F#5*2 . . . .',
  'G5*3 B5*2 G5*3 E5*2 B4*2 E5*2 . .',
  'F#5*2 A5*2 F#5*4 D5*4 A4*4',
];

const comp = chordLine('comp', 4);
const bass = bassLine('laid', 2);

b.section(A, { lead: tuneA, comp, bass, drums: DRUMS.lazy });
b.section(A, { lead: tuneA2, comp, bass, arp: arpLine('eighth', 5), drums: DRUMS.lazy });
b.section(B, { lead: tuneB, comp, bass, drums: DRUMS.lazy });
b.section(A, { lead: tuneA, comp, bass, arp: arpLine('eighth', 5), drums: DRUMS.lazy });
b.section(B, { lead: tuneB, comp, bass, arp: arpLine('eighth', 5), drums: DRUMS.lazy });

export const menu = b.build(0);
