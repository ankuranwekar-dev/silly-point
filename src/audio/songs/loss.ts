/** loss: A minor, 96 bpm, three bars (7.5 s). Soft triangle and electric piano, a falling line that settles. */
import { INSTRUMENTS } from './instruments';
import { DRUMS, SongBuilder, bassLine, chordLine } from './compose';

const b = new SongBuilder({
  id: 'loss', bpm: 96, loops: false, instruments: INSTRUMENTS,
  channels: [
    { name: 'lead', inst: 'leadSoft', vol: 1, pan: 0 },
    { name: 'comp', inst: 'epiano', vol: 0.9, pan: -0.2 },
    { name: 'bass', inst: 'bassSoft', vol: 1, pan: 0 },
    { name: 'pad', inst: 'pad', vol: 0.9, pan: 0 },
    { name: 'drums', inst: 'kit', vol: 0.6, pan: 0 },
  ],
});

b.section(['Am', 'Dm', 'Am'], {
  lead: ['E5*4 . D5*2 C5*2 B4*2 A4*4 .', 'F5*4 . E5*2 D5*2 C5*2 D5*4 .', 'C5*4 B4*2 . A4*9'],
  comp: chordLine('half', 4),
  bass: [bassLine('half')('Am'), bassLine('half')('Dm'), bassLine('whole')('Am')],
  pad: chordLine('hold', 3),
  drums: [DRUMS.light, DRUMS.light, DRUMS.rest],
});

export const loss = b.build(0);
