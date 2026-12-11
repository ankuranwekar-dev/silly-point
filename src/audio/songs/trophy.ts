/** trophy: C major, 120 bpm, six bars (12 s). A triumphant brass fanfare with timpani rolls and a bell shimmer on the last chord. */
import { INSTRUMENTS } from './instruments';
import { DRUMS, SongBuilder, bassLine, chordLine, crashOn1, transpose } from './compose';

const b = new SongBuilder({
  id: 'trophy', bpm: 120, loops: false, instruments: INSTRUMENTS,
  channels: [
    { name: 'lead', inst: 'brass', vol: 1, pan: 0 },
    { name: 'horns', inst: 'brass', vol: 0.7, pan: -0.3 },
    { name: 'bell', inst: 'bell', vol: 0.8, pan: 0.25 },
    { name: 'stab', inst: 'stab', vol: 0.9, pan: 0.2 },
    { name: 'bass', inst: 'bass', vol: 1, pan: 0 },
    { name: 'pad', inst: 'pad', vol: 1, pan: 0 },
    { name: 'drums', inst: 'kit', vol: 1, pan: 0 },
  ],
});

const lead = [
  'C5*2 . C5 E5*3 . G5*2 C6*4 . .',
  'A5*2 . A5 C6*3 . A5*2 F5*4 . .',
  'E5*2 . E5 G5*3 . C6*2 E6*4 . .',
  'F6*4 E6*2 D6*2 C6*4 A5*4',
  'D6*2 . D6 D6*2 B5*2 G5*2 . . . . B5 D6',
  'C6*12 . . . .',
];

b.section(['C', 'F', 'C', 'F', 'G', 'C'], {
  lead,
  horns: lead.map((r, i) => (i === 5 ? 'E5*12 . . . .' : transpose(r, -12))),
  bell: ['', '', '', '', '', 'C6 E6 G6 C7 G6 E6 C6 G5 C6 E6 G6 C7 . . . .'],
  stab: [chordLine('push')('C'), chordLine('push')('F'), chordLine('push')('C'), chordLine('push')('F'), chordLine('hits')('G'), chordLine('hold')('C')],
  bass: [bassLine('drive')('C'), bassLine('drive')('F'), bassLine('drive')('C'), bassLine('drive')('F'), bassLine('drive')('G'), bassLine('whole')('C')],
  pad: [chordLine('hold', 3)('C'), chordLine('hold', 3)('F'), chordLine('hold', 3)('C'), chordLine('hold', 3)('F'), chordLine('hold', 3)('G'), chordLine('hold', 3)('C')],
  drums: [crashOn1(DRUMS.drive), DRUMS.drive, DRUMS.drive, DRUMS.fill1, DRUMS.tomRoll, crashOn1(DRUMS.hits)],
});

export const trophy = b.build(0);
