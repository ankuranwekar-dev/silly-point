/**
 * Thirteen invented grounds: one per nation plus the neutral final venue.
 * Place names are made up or generic; none is a real stadium.
 * Ids are '<TEAMID>-ground' for home grounds (matching Team.homeGroundId) and 'final-venue'.
 */
import type { Ground } from '../core';

export const GROUNDS: Ground[] = [
  {
    id: 'AFG-ground', name: 'Bahar Valley Ground', city: 'Sarbagh', countryId: 'AFG',
    boundary: { straight: 66, square: 63 }, pitch: 'dusty', weather: ['sunny', 'overcast'],
    grass: '#7c9a4a', crowd: { colours: ['#c8102e', '#1d5fb5', '#f0efe8', '#1a1a1a'], density: 0.8 },
    landmark: 'mountains', floodlights: true,
  },
  {
    id: 'AUS-ground', name: 'Red Gum Park', city: 'Wattle Bay', countryId: 'AUS',
    boundary: { straight: 74, square: 78 }, pitch: 'flat', weather: ['sunny', 'overcast'],
    grass: '#4f9a3a', crowd: { colours: ['#f5c400', '#0b6b3a', '#ffffff', '#e9eef2'], density: 0.65 },
    landmark: 'bigScreen', floodlights: true,
  },
  {
    id: 'BAN-ground', name: 'Riverbend Oval', city: 'Padmapur', countryId: 'BAN',
    boundary: { straight: 65, square: 62 }, pitch: 'dusty', weather: ['humid', 'overcast', 'sunny'],
    grass: '#3f8f3a', crowd: { colours: ['#006a4e', '#d62839', '#ffffff', '#f2c230'], density: 0.9 },
    landmark: 'waterTower', floodlights: true,
  },
  {
    id: 'ENG-ground', name: 'Marlow Heath Cricket Ground', city: 'Marlow Heath', countryId: 'ENG',
    boundary: { straight: 68, square: 71 }, pitch: 'green', weather: ['overcast', 'sunny'],
    grass: '#3e8a34', crowd: { colours: ['#14285f', '#c8102e', '#ffffff', '#d8d2b8'], density: 0.6 },
    landmark: 'oldPavilion', floodlights: false,
  },
  {
    id: 'IND-ground', name: 'Saffron Gate Stadium', city: 'Rajkund', countryId: 'IND',
    boundary: { straight: 70, square: 67 }, pitch: 'dusty', weather: ['sunny', 'humid'],
    grass: '#5f9a3a', crowd: { colours: ['#35a0ff', '#ff8a1f', '#ffffff', '#1b4fa8'], density: 0.95 },
    landmark: 'clockTower', floodlights: true,
  },
  {
    id: 'IRE-ground', name: 'Carrow Hill Park', city: 'Carrowmore Vale', countryId: 'IRE',
    boundary: { straight: 63, square: 62 }, pitch: 'green', weather: ['overcast', 'sunny'],
    grass: '#2f8a3a', crowd: { colours: ['#17a34a', '#ffffff', '#0d3b66', '#e8e3d3'], density: 0.55 },
    landmark: 'lighthouse', floodlights: false,
  },
  {
    id: 'NZ-ground', name: 'Tawhai Bay Domain', city: 'Tawhai Bay', countryId: 'NZ',
    boundary: { straight: 64, square: 69 }, pitch: 'green', weather: ['overcast', 'sunny'],
    grass: '#3f9a3e', crowd: { colours: ['#141414', '#c5ccd6', '#ffffff', '#2a6f4a'], density: 0.6 },
    landmark: 'hills', floodlights: true,
  },
  {
    id: 'PAK-ground', name: 'Lion Gate Stadium', city: 'Shergarh', countryId: 'PAK',
    boundary: { straight: 71, square: 68 }, pitch: 'cracked', weather: ['sunny', 'humid'],
    grass: '#6f9a3a', crowd: { colours: ['#0b7a37', '#ffffff', '#9bd23c', '#0a4f25'], density: 0.9 },
    landmark: 'floodlightPylons', floodlights: true,
  },
  {
    id: 'SA-ground', name: 'Kopje Ridge Ground', city: 'Silverton Hills', countryId: 'SA',
    boundary: { straight: 72, square: 74 }, pitch: 'flat', weather: ['sunny', 'overcast'],
    grass: '#6f9f3a', crowd: { colours: ['#0d4f3c', '#f2b900', '#ffffff', '#c8d6c4'], density: 0.65 },
    landmark: 'grassBank', floodlights: true,
  },
  {
    id: 'SL-ground', name: 'Palmyra Esplanade', city: 'Galwatte', countryId: 'SL',
    boundary: { straight: 66, square: 64 }, pitch: 'dusty', weather: ['humid', 'sunny', 'overcast'],
    grass: '#3f9a45', crowd: { colours: ['#1e3a8a', '#ffd100', '#ffffff', '#b8332b'], density: 0.85 },
    landmark: 'harbourCranes', floodlights: true,
  },
  {
    id: 'WI-ground', name: 'Trade Winds Oval', city: 'Port Sandcay', countryId: 'WI',
    boundary: { straight: 69, square: 66 }, pitch: 'flat', weather: ['sunny', 'humid'],
    grass: '#58a83a', crowd: { colours: ['#7a1f3d', '#f2b705', '#ffffff', '#1fa38a'], density: 0.8 },
    landmark: 'palmTrees', floodlights: true,
  },
  {
    id: 'ZIM-ground', name: 'Baobab Fields', city: 'Mutorwe', countryId: 'ZIM',
    boundary: { straight: 67, square: 70 }, pitch: 'cracked', weather: ['sunny', 'overcast'],
    grass: '#7a9a3f', crowd: { colours: ['#d4252b', '#f5c400', '#1b5e20', '#ffffff'], density: 0.45 },
    landmark: 'treeLine', floodlights: false,
  },
  {
    id: 'final-venue', name: 'Meridian Park', city: 'Crestmoor', countryId: null,
    boundary: { straight: 73, square: 72 }, pitch: 'flat', weather: ['sunny', 'overcast', 'humid'],
    grass: '#4a9a3c', crowd: { colours: ['#ffffff', '#f2b705', '#1e5fd0', '#c8102e'], density: 1 },
    landmark: 'bigScreen', floodlights: true,
  },
];

export function getGround(id: string): Ground {
  const g = GROUNDS.find((x) => x.id === id);
  if (!g) throw new Error(`unknown ground '${id}'`);
  return g;
}
