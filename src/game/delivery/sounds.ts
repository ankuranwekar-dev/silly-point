/** Which sound effects and crowd cues a stretch of ball events should trigger. Pure, so it can be tested. */
import type { BallEvent, CrowdCue, SfxId, ShotId, TimingGrade } from '../../core';

export interface SoundCue { sfx: SfxId; pitch?: number }
export interface CrowdEvent { cue: CrowdCue; intensity: number }

const DEFENCE: readonly ShotId[] = ['blockFront', 'blockBack'];
const BIG_SHOTS: readonly ShotId[] = ['loftedStraight', 'loftedCover', 'loftedOn', 'slog', 'slogSweep', 'hook', 'pull', 'ramp', 'upperCut'];

export function soundsFor(events: readonly BallEvent[], from: number): { sfx: SoundCue[]; crowd: CrowdEvent[] } {
  const sfx: SoundCue[] = [];
  const crowd: CrowdEvent[] = [];
  for (let i = from; i < events.length; i++) {
    const e = events[i]!;
    switch (e.kind) {
      case 'release': sfx.push({ sfx: 'speedGun' }); break;
      case 'pitched': sfx.push({ sfx: 'bounce' }); break;
      case 'shot': {
        // The outcome of the swing is the next events at the same tick.
        let beaten = false;
        let edged = false;
        let middled = false;
        for (let j = i + 1; j < events.length && events[j]!.t === e.t; j++) {
          const k = events[j]!.kind;
          if (k === 'beaten') beaten = true;
          else if (k === 'edged') edged = true;
          else if (k === 'middled') middled = true;
        }
        if (beaten) sfx.push({ sfx: 'swish' });
        else if (edged) sfx.push({ sfx: 'batEdge' });
        else if (DEFENCE.includes(e.shot)) sfx.push({ sfx: 'batBlock' });
        else if (middled && (BIG_SHOTS.includes(e.shot) || isPerfect(e.timing))) sfx.push({ sfx: 'batBig' });
        else sfx.push({ sfx: 'batClean' });
        break;
      }
      case 'hitPad': sfx.push({ sfx: 'padThud' }); break;
      case 'hitBody': sfx.push({ sfx: 'bodyThud' }); break;
      case 'hitStumps': sfx.push({ sfx: 'stumps' }); break;
      case 'keeperTake': sfx.push({ sfx: e.clean ? 'gloveTake' : 'ropeThud' }); break;
      case 'appeal': crowd.push({ cue: 'appeal', intensity: 0.8 }); break;
      case 'beaten': crowd.push({ cue: 'groan', intensity: 0.3 }); break;
      default: break;
    }
  }
  return { sfx, crowd };
}

function isPerfect(g: TimingGrade): boolean {
  return g === 'perfect';
}
