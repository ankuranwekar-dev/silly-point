/**
 * title: D major, 128 bpm. Anthemic. The signature hook is the two-bar rise
 * F#-A-D(high) over D then E-C#-A over A; the middle section strips back to bells.
 */
import { INSTRUMENTS } from './instruments';
import { DRUMS, REST_BAR, SongBuilder, arpLine, bassLine, chordLine, crashOn1, transpose } from './compose';

const b = new SongBuilder({
  id: 'title', bpm: 128, loops: true, instruments: INSTRUMENTS,
  channels: [
    { name: 'lead', inst: 'lead', vol: 1, pan: 0 },
    { name: 'bell', inst: 'bell', vol: 0.9, pan: -0.15 },
    { name: 'harm', inst: 'harm', vol: 0.9, pan: -0.25 },
    { name: 'stab', inst: 'stab', vol: 0.9, pan: 0.25 },
    { name: 'bass', inst: 'bass', vol: 1, pan: 0 },
    { name: 'arp', inst: 'arp', vol: 1, pan: 0.3 },
    { name: 'pad', inst: 'pad', vol: 1, pan: 0 },
    { name: 'drums', inst: 'kit', vol: 1, pan: 0 },
  ],
});

// ---- the hook, bar by bar ------------------------------------------------------
const hookA = [
  'F#4*2 A4 D5*3 A4 . F#4*2 A4 B4 A4*2 . .',
  'E5*2 C#5 A4*3 B4 . C#5*2 B4 A4 B4*2 . .',
  'D5*2 F#5 B5*3 F#5 . D5*2 F#5 E5 D5*2 . .',
  'D5*2 B4 G4*3 B4 . D5*2 E5 D5 B4*2 . .',
  'F#4*2 A4 D5*3 A4 . F#4*2 A4 D5 F#5*2 . .',
  'E5*2 C#5 A4*3 C#5 . E5*2 C#5 E5 A5*2 . .',
  'B4*2 D5 G5*3 D5 . B4*2 D5 E5 D5*2 . .',
  'E5*2 . E5 E5*2 C#5 A4*2 . . . . . A4 C#5',
];
const chorus = [
  'F#5*4 D5*2 F#5*2 B5*4 A5*2 F#5*2',
  'G5*4 D5*2 G5*2 B5*4 A5*2 G5*2',
  'F#5*4 D5*2 F#5*2 A5*4 F#5*2 D5*2',
  'E5*4 A4*2 C#5*2 E5*4 C#5*2 A4*2',
  'B5*2 A5 F#5 B5*2 A5 F#5 D6*4 B5*2 A5 F#5',
  'B5*2 A5 G5 B5*2 A5 G5 D6*4 B5*2 A5 G5',
  'C#6*2 B5 A5 C#6*2 B5 A5 E6*6 . .',
  '. . . . . . . . . . . . E5 F#5 G#5 A5',
];
const bridge = [
  'D5*4 . . . . F#5*8',
  'E5*4 D5*4 B4*8',
  'D5*4 . . . . G5*8',
  'F#5*4 E5*4 D5*8',
  'E5*4 . . . . G5*8',
  'F#5*4 E5*4 B4*8',
  'A4*2 C#5*2 E5*4 A5*4 . . . .',
  'E5 . E5 . E5 . E5 . E5 E5 E5 E5 F#5 F#5 G#5 G#5',
];

const verseChords = ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'A'];
const chorusChords = ['Bm', 'G', 'D', 'A', 'Bm', 'G', 'A', 'A'];
const bridgeChords = ['Bm', 'Bm', 'G', 'G', 'Em', 'Em', 'A', 'A'];

// Intro: drums and bass build, a short brass call to the first verse.
b.section(['D', 'D', 'G', 'A'], {
  stab: ['', '', chordLine('hits')('G'), chordLine('hits')('A')],
  bass: bassLine('whole'),
  pad: chordLine('hold', 3),
  lead: [REST_BAR, REST_BAR, '. . . . B4*2 . . D5*2 . . G5*2 . .', 'E5*2 . . . . A5*6 . . . .'],
  drums: [DRUMS.kick4, DRUMS.light, DRUMS.roll, DRUMS.fill1],
});

// Verse: the hook, driving.
b.section(verseChords, {
  lead: hookA,
  stab: chordLine('off'),
  bass: bassLine('drive'),
  drums: [crashOn1(DRUMS.drive), DRUMS.drive, DRUMS.drive, DRUMS.drive, DRUMS.drive, DRUMS.drive, DRUMS.drive, DRUMS.fill1],
});
const loopFrom = 4;

// Chorus: long notes soaring over a 16th-note arpeggio.
b.section(chorusChords, {
  lead: chorus,
  harm: chorus.map((r) => transpose(r, -12)),
  stab: chordLine('push'),
  bass: bassLine('bounce'),
  arp: arpLine('up16', 5),
  pad: chordLine('hold', 3),
  drums: [crashOn1(DRUMS.sixteen), DRUMS.sixteen, DRUMS.sixteen, DRUMS.sixteen, DRUMS.sixteen, DRUMS.sixteen, DRUMS.sixteen, DRUMS.roll],
});

// Verse again, fuller: octave harmony and arpeggios.
b.section(verseChords, {
  lead: hookA,
  harm: hookA.map((r) => transpose(r, -12)),
  stab: chordLine('off'),
  bass: bassLine('drive'),
  arp: arpLine('eighth', 5),
  drums: [crashOn1(DRUMS.drive), DRUMS.drive, DRUMS.drive, DRUMS.drive, DRUMS.drive, DRUMS.drive, DRUMS.drive, DRUMS.fill1],
});

// Bridge: stripped to bells and pad, then a snare build.
b.section(bridgeChords, {
  bell: bridge,
  pad: chordLine('hold', 3),
  bass: bassLine('whole'),
  arp: arpLine('eighth', 5),
  drums: [DRUMS.light, DRUMS.light, DRUMS.light, DRUMS.light, DRUMS.half, DRUMS.half, DRUMS.fill1, DRUMS.roll],
});

// Final chorus-verse at full power, then round to the verse again.
b.section(verseChords, {
  lead: hookA,
  harm: hookA.map((r) => transpose(r, -12)),
  stab: chordLine('push'),
  bass: bassLine('bounce'),
  arp: arpLine('up16', 5),
  pad: chordLine('hold', 3),
  drums: [crashOn1(DRUMS.sixteen), DRUMS.sixteen, DRUMS.sixteen, DRUMS.sixteen, DRUMS.sixteen, DRUMS.sixteen, DRUMS.sixteen, DRUMS.fill1],
});

export const title = b.build(loopFrom);
