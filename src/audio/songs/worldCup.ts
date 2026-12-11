/**
 * worldCup: Bb major, 136 bpm. Big and celebratory: carnival-style drums, brass on the
 * tune, bells on the chorus. 36 bars (intro, verse, chorus, verse, chorus), about 64 s.
 */
import { INSTRUMENTS } from './instruments';
import { DRUMS, SongBuilder, arpLine, bassLine, chordLine, crashOn1, transpose } from './compose';

const b = new SongBuilder({
  id: 'worldCup', bpm: 136, loops: true, instruments: INSTRUMENTS,
  channels: [
    { name: 'lead', inst: 'brass', vol: 1, pan: 0 },
    { name: 'harm', inst: 'leadBright', vol: 0.8, pan: -0.25 },
    { name: 'bell', inst: 'bell', vol: 0.9, pan: 0.2 },
    { name: 'stab', inst: 'stab', vol: 0.9, pan: 0.25 },
    { name: 'bass', inst: 'bass', vol: 1, pan: 0 },
    { name: 'arp', inst: 'arp', vol: 1, pan: -0.3 },
    { name: 'drums', inst: 'kit', vol: 1, pan: 0 },
  ],
});

const intro = [
  'Bb4*2 . Bb4 D5*3 . F5*2 Bb5*4 . .',
  'A5*2 . G5 F5*3 . D5*2 F5*4 . .',
  'G5*2 . G5 Bb5*3 . Eb6*2 D6*2 Bb5*2 . .',
  'C6*2 . C6 C6*2 A5*2 F5*2 . . . . A5 C6',
];
const verse = [
  'D5 . D5 F5*2 D5 . D5 Bb4*2 D5 F5*2 . . .',
  'C5 . C5 A4*2 C5 . C5 F4*2 A4 C5*2 . . .',
  'Bb4 . Bb4 D5*2 Bb4 . Bb4 G4*2 Bb4 D5*2 . . .',
  'Bb4 . Bb4 G4*2 Bb4 . Bb4 Eb5*2 G5 Bb5*2 . . .',
  'D5 . D5 F5*2 D5 . D5 Bb5*2 A5 F5*2 . . .',
  'C5 . C5 A4*2 C5 . C5 F5*2 E5 C5*2 . . .',
  'G5*2 Eb5*2 Bb4*2 G4*2 Bb4*2 Eb5*2 G5*4',
  'A5*2 F5*2 C5*2 A4*2 . . . . C5 D5 E5 F5',
];
const chorus = [
  'G5*4 Bb5*4 G5*2 Eb5*2 G5*4',
  'A5*4 C6*4 A5*2 F5*2 A5*4',
  'Bb5*6 A5*2 F5*4 D5*4',
  'G5*3 . Bb5*2 D6*4 C6*2 Bb5*2 . .',
  'G5*4 Bb5*4 Eb6*4 Bb5*4',
  'A5*4 C6*4 F6*4 C6*4',
  'D6*6 C6*2 Bb5*4 F5*4',
  'A5*2 . A5 C6*2 . C6 D6*2 E6*2 F6*4',
];

const verseChords = ['Bb', 'F', 'Gm', 'Eb', 'Bb', 'F', 'Eb', 'F'];
const chorusChords = ['Eb', 'F', 'Bb', 'Gm', 'Eb', 'F', 'Bb', 'F'];
const verseDrums = [crashOn1(DRUMS.carnival), ...Array<string>(6).fill(DRUMS.carnival), DRUMS.fill1];
const chorusDrums = [crashOn1(DRUMS.sixteen), ...Array<string>(6).fill(DRUMS.sixteen), DRUMS.tomRoll];

b.section(['Bb', 'Bb', 'Eb', 'F'], {
  lead: intro,
  stab: chordLine('hits'),
  bass: bassLine('whole'),
  drums: [DRUMS.kick4, DRUMS.carnival, DRUMS.fill1, DRUMS.tomRoll],
});
const loopFrom = b.position;

b.section(verseChords, { lead: verse, stab: chordLine('off'), bass: bassLine('bounce'), drums: verseDrums });
b.section(chorusChords, {
  lead: chorus,
  harm: chorus.map((r) => transpose(r, -12)),
  bell: chorus.map((r, i) => (i % 2 === 0 ? r : '')),
  stab: chordLine('push'),
  bass: bassLine('drive'),
  arp: arpLine('up16', 5),
  drums: chorusDrums,
});
b.section(verseChords, {
  lead: verse,
  harm: verse.map((r) => transpose(r, -12)),
  stab: chordLine('off'),
  bass: bassLine('bounce'),
  arp: arpLine('eighth', 5),
  drums: verseDrums,
});
b.section(chorusChords, {
  lead: chorus,
  harm: chorus.map((r) => transpose(r, -12)),
  stab: chordLine('push'),
  bass: bassLine('drive'),
  arp: arpLine('up16', 5),
  drums: chorusDrums,
});

export const worldCup = b.build(loopFrom);
