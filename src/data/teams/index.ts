import { AFG } from './afg';
import { AUS } from './aus';
import { BAN } from './ban';
import { ENG } from './eng';
import { IND } from './ind';
import { IRE } from './ire';
import { NZ } from './nz';
import { PAK } from './pak';
import { SA } from './sa';
import { SL } from './sl';
import { WI } from './wi';
import { ZIM } from './zim';
import type { TeamEntry } from './kit';

export type { TeamEntry } from './kit';

/** Alphabetical by full name, which is also the order the team picker lists them. */
export const TEAM_LIST: TeamEntry[] = [AFG, AUS, BAN, ENG, IND, IRE, NZ, PAK, SA, SL, WI, ZIM];
