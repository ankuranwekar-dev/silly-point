/**
 * Prints every squad as a readable table: `npm run roster` (or `npx tsx tools/roster.ts [TEAMID]`).
 */
import { XI_SIZE } from '../src/core';
import type { Player } from '../src/core';
import { TEAMS, overall, xiStrength } from '../src/data';

const only = process.argv[2]?.toUpperCase();

function bowlText(p: Player): string {
  const b = p.bowling;
  if (!b) return '-';
  return `${b.style}${b.arm === 'L' && (b.style === 'fast' || b.style === 'fastMedium' || b.style === 'medium') ? '(L)' : ''} ${b.speedKph}k s${b.skill}`;
}

for (const team of TEAMS) {
  if (only && team.id !== only) continue;
  const xi = team.squad.slice(0, XI_SIZE);
  const spin = xi.filter((p) => p.bowling && !['fast', 'fastMedium', 'medium'].includes(p.bowling.style)).length;
  console.info(`\n${team.name} (${team.id})  XI strength ${xiStrength(team.squad).toFixed(1)}  spinBias ${team.style.spinBias}  aggression ${team.style.batAggression}  XI spinners ${spin}`);
  console.info('  #  name                 short        role        bat pace spin pow agg  bowling                 keep  look');
  team.squad.forEach((p, i) => {
    const a = p.appearance;
    console.info(
      `${i === XI_SIZE ? '  --- reserves ---\n' : ''}  ${String(i + 1).padStart(2)} ${p.name.padEnd(20)} ${p.shortName.padEnd(12)} ${p.role.padEnd(11)} ${p.bats}  `
      + `${String(p.batting.vsPace).padStart(3)}  ${String(p.batting.vsSpin).padStart(3)}  ${String(p.batting.power).padStart(3)} ${String(p.batting.aggression).padStart(3)}  `
      + `${bowlText(p).padEnd(23)} ${String(p.fielding.keeping || '-').padStart(4)}  `
      + `s${a.skin} ${a.hair}/${a.hairColour}/${a.facialHair}/${a.build}/${a.height}/${a.battingHeadwear}  ovr ${overall(p).toFixed(0)}`,
    );
  });
}
