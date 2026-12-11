/** win: G major, 132 bpm, four bars (about 7.3 s). A bright brass jingle that ends on a held G. */
import { INSTRUMENTS } from './instruments';
import { DRUMS, SongBuilder, bassLine, chordLine, crashOn1 } from './compose';

const b = new SongBuilder({
  id: 'win', bpm: 132, loops: false, instruments: INSTRUMENTS,
  channels: [
    { name: 'lead', inst: 'brass', vol: 1, pan: 0 },
    { name: 'bell', inst: 'bell', vol: 0.8, pan: 0.25 },
    { name: 'stab', inst: 'stab', vol: 0.9, pan: -0.2 },
    { name: 'bass', inst: 'bass', vol: 1, pan: 0 },
    { name: 'pad', inst: 'pad', vol: 1, pan: 0 },
    { name: 'drums', inst: 'kit', vol: 1, pan: 0 },
  ],
});

b.section(['G', 'C', 'D', 'G'], {
  lead: [
    'G5*2 . G5 B5*3 . D6*2 B5*4 . .',
    'C6*2 . C6 E6*3 . D6*2 C6*4 . .',
    'A5*2 . A5 D6*3 . F#6*2 E6*2 D6*2 . .',
    'G5*2 B5*2 D6*2 G6*10',
  ],
  bell: ['', '', '', 'G6 . D6 . B5 . G5 . . . . . . . . .'],
  stab: [chordLine('push')('G'), chordLine('push')('C'), chordLine('push')('D'), chordLine('hits')('G')],
  bass: [bassLine('drive')('G'), bassLine('drive')('C'), bassLine('drive')('D'), bassLine('whole')('G')],
  pad: [chordLine('hold', 3)('G'), chordLine('hold', 3)('C'), chordLine('hold', 3)('D'), chordLine('hold', 3)('G')],
  drums: [crashOn1(DRUMS.drive), DRUMS.drive, DRUMS.fill1, crashOn1(DRUMS.hits)],
});

export const win = b.build(0);
