/** Invented TV channel, commentators and sponsor boards. */
import type { Commentator, Hex } from '../core';

export interface Broadcaster {
  /** On-screen logo text, at most 10 characters. */
  name: string;
  tagline: string;
  colours: { primary: Hex; secondary: Hex; accent: Hex; text: Hex };
  /** Brief for the artist: what the logo should look like. */
  logoMotif: string;
}

export const BROADCASTER: Broadcaster = {
  name: 'ORBIT 8',
  tagline: 'Every ball. Every day.',
  colours: { primary: '#0b1d4f', secondary: '#ff8a00', accent: '#37d0ff', text: '#ffffff' },
  logoMotif: 'A ringed planet in orange on deep blue, the ring tilted so it reads as a ball seam, with a chunky italic "8".',
};

export const COMMENTATORS: Commentator[] = [
  {
    id: 'veteran',
    name: 'Walter Ashgrove',
    bio: 'Played a few seasons of county-style cricket before a knee gave out, then forty years behind a microphone. Dry as a Test-match sandwich, never raises his voice, and means every word.',
  },
  {
    id: 'excitable',
    name: 'Rocco Delaney',
    bio: 'Former club fast bowler who treats every boundary like a goal in a cup final. Loud, quick, delighted by everything, and occasionally right about the score.',
  },
];

export interface Sponsor {
  id: string;
  /** Board text, at most 14 characters. */
  text: string;
  kind: string;
  colours: [Hex, Hex];
}

export const SPONSORS: Sponsor[] = [
  { id: 'fizzo', text: 'FIZZO COLA', kind: 'soft drink', colours: ['#d62839', '#ffffff'] },
  { id: 'zap', text: 'ZAP POWER', kind: 'batteries', colours: ['#ffd100', '#101010'] },
  { id: 'sureway', text: 'SUREWAY', kind: 'insurance', colours: ['#0b3d91', '#ffffff'] },
  { id: 'vidvault', text: 'VIDEO VAULT', kind: 'video rentals', colours: ['#7a1fa2', '#ffe14d'] },
  { id: 'crunchpop', text: 'CRUNCHPOP', kind: 'breakfast cereal', colours: ['#ff8a1f', '#2a1a0a'] },
  { id: 'brightspark', text: 'BRIGHTSPARK', kind: 'light bulbs', colours: ['#fff3a0', '#1a2a6c'] },
  { id: 'airfleet', text: 'AIRFLEET', kind: 'airline', colours: ['#0d8bd9', '#ffffff'] },
  { id: 'snapshot', text: 'SNAPSHOT 24', kind: 'photo film', colours: ['#f2b705', '#c8102e'] },
  { id: 'megamilk', text: 'MEGA MILK', kind: 'dairy', colours: ['#ffffff', '#1a64c8'] },
  { id: 'turbobyte', text: 'TURBOBYTE', kind: 'home computers', colours: ['#1c1c3a', '#37ff9a'] },
  { id: 'dialwise', text: 'DIALWISE', kind: 'phone network', colours: ['#17a34a', '#ffffff'] },
  { id: 'gripwell', text: 'GRIPWELL', kind: 'sports shoes', colours: ['#e8e8e8', '#e4572e'] },
];
