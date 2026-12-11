/**
 * prematch: F major, 140 bpm, four bars (about 6.9 s), plays once. A broadcast
 * intro: snare roll, a brass fanfare that climbs, a big final chord with a crash.
 */
import { INSTRUMENTS } from './instruments';
import { DRUMS, SongBuilder, bassLine, chordLine, crashOn1 } from './compose';

const b = new SongBuilder({
  id: 'prematch', bpm: 140, loops: false, instruments: INSTRUMENTS,
  channels: [
    { name: 'lead', inst: 'brass', vol: 1, pan: 0 },
    { name: 'stab', inst: 'stab', vol: 1, pan: 0.2 },
    { name: 'bass', inst: 'bass', vol: 1, pan: 0 },
    { name: 'pad', inst: 'pad', vol: 1, pan: 0 },
    { name: 'bell', inst: 'bell', vol: 0.8, pan: -0.2 },
    { name: 'drums', inst: 'kit', vol: 1, pan: 0 },
  ],
});

const lead = [
  'C5*2 . C5 F5*3 . A5*2 C6*4 . .',
  'Bb5*2 . A5 Bb5*3 . D6*2 C6*4 . .',
  'G5*2 . G5 C6*3 . E6*2 D6*2 C6*2 . .',
  'F5*2 A5*2 C6*12',
];

b.section(['F', 'Bb', 'C', 'F'], {
  lead,
  stab: [chordLine('push')('F'), chordLine('push')('Bb'), chordLine('push')('C'), chordLine('hits')('F')],
  bass: [bassLine('drive')('F'), bassLine('drive')('Bb'), bassLine('drive')('C'), bassLine('whole')('F')],
  pad: [chordLine('hold', 3)('F'), chordLine('hold', 3)('Bb'), chordLine('hold', 3)('C'), chordLine('hold', 3)('F')],
  bell: ['', '', '', 'F6*3 . . . . . . . . . . . . .'],
  drums: [DRUMS.roll, DRUMS.drive, DRUMS.fill1, crashOn1(DRUMS.hits)],
});

export const prematch = b.build(0);
