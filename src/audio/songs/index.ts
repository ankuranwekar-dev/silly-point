import type { TrackId } from '../../core';
import type { Song } from '../format';
import { inningsBreak } from './inningsBreak';
import { loss } from './loss';
import { menu } from './menu';
import { prematch } from './prematch';
import { title } from './title';
import { trophy } from './trophy';
import { win } from './win';
import { worldCup } from './worldCup';

export const SONGS: Record<TrackId, Song> = { title, menu, prematch, inningsBreak, worldCup, win, loss, trophy };
