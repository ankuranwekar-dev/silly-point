/** Measures how long a ball takes end to end (leave, no shot) for each bowler style. Run: npx tsx tools/ballclock.ts */
import { getGround, getTeam, kitsForMatch } from '../src/data';
import { BallDirector } from '../src/game/delivery/director';
import type { BallRequest } from '../src/game/delivery/types';
import type { Difficulty } from '../src/core';

const ind = getTeam('IND');
const aus = getTeam('AUS');
const kits = kitsForMatch(ind, aus, 'oneDay');
const ground = getGround(ind.homeGroundId);
const none = { held: () => false, pressed: () => false, released: () => false, dir: () => null, events: () => [], device: 'keyboard' as const };

for (const difficulty of ['club', 'firstClass', 'international'] as Difficulty[]) {
  const speeds = { club: 0.6, firstClass: 0.7, international: 0.8 }[difficulty];
  for (const team of [aus, ind]) {
    for (const bowler of team.squad.filter((p) => p.bowling).slice(0, 12)) {
      const req: BallRequest = {
        seed: 7, human: 'bat', bowler, striker: ind.squad[0]!, nonStriker: ind.squad[1]!, keeper: aus.squad.find((p) => p.role === 'keeper')!,
        batKit: kits.home, fieldKit: kits.away, ground,
        conditions: { pitch: ground.pitch, wear: 0.2, weather: 'sunny', light: 'day', ballAgeOvers: 5, ball: 'white' },
        difficulty, gameSpeed: speeds,
      };
      let wall = 0;
      const d = new BallDirector(req, { sfx() {}, crowd() {}, haptic() {}, onPause() {}, onDone() {}, recentLines: [], now: () => wall });
      let frames = 0;
      let release = 0;
      while (d.phase !== 'done' && frames < 3000) { wall += 1000 / 60; d.update(1 / 60, none); frames++; if (!release && d.phase === 'flight') release = frames / 60; }
      console.info(difficulty.padEnd(13), bowler.bowling!.style.padEnd(16), 'release', release.toFixed(2), 'total', (frames / 60).toFixed(2), d.report?.headline);
    }
  }
}
