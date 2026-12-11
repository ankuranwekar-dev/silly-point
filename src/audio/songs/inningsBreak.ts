/**
 * inningsBreak: D minor, 88 bpm, brushed and laid back. Vibraphone tune over soft
 * electric piano; 16 bars (A, A, B, A) of about 44 seconds, loops.
 */
import { INSTRUMENTS } from './instruments';
import { DRUMS, SongBuilder, bassLine, chordLine } from './compose';

const b = new SongBuilder({
  id: 'inningsBreak', bpm: 88, swing: 0.2, loops: true, instruments: INSTRUMENTS,
  channels: [
    { name: 'lead', inst: 'vibes', vol: 1, pan: 0.15 },
    { name: 'comp', inst: 'epiano', vol: 0.9, pan: -0.2 },
    { name: 'bass', inst: 'bassSoft', vol: 1, pan: 0 },
    { name: 'pad', inst: 'pad', vol: 0.8, pan: 0 },
    { name: 'drums', inst: 'kit', vol: 0.7, pan: 0 },
  ],
});

const A = ['Dm7', 'Gm7', 'Bbmaj7', 'A7'];
const B = ['Fmaj7', 'Dm7', 'Gm7', 'C7'];

const tuneA = [
  'A4*3 . C5*2 . D5*3 . C5*2 A4*2 .',
  'Bb4*3 . D5*2 . G5*3 . F5*2 D5*2 .',
  'D5*3 . F5*2 . A5*3 . G5*2 F5*2 .',
  'E5*3 . G5*2 . E5*3 . C#5*2 A4*2 .',
];
const tuneB = [
  'C5*3 . E5*2 . A5*3 . G5*2 E5*2 .',
  'F5*3 . D5*2 . A4*3 . C5*2 D5*2 .',
  'Bb4*2 D5*2 F5*4 G5*3 . F5*2 D5*2',
  'E5*3 . G5*2 . Bb5*3 . A5*2 G5*2 .',
];

const common = { comp: chordLine('comp', 4), bass: bassLine('slow', 2), pad: chordLine('hold', 3), drums: DRUMS.brush };

b.section(A, { ...common, lead: tuneA });
b.section(A, { ...common, lead: tuneA });
b.section(B, { ...common, lead: tuneB });
b.section(A, { ...common, lead: tuneA });

export const inningsBreak = b.build(0);
