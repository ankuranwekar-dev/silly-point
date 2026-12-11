/** Audio lab: every track, sound effect and crowd cue on big buttons, usable on a phone. */
import { CROWD_CUES, SFX_IDS, TRACK_IDS, createAudio } from '../src/audio';
import type { CrowdCue, SfxId, TrackId } from '../src/audio';

const audio = createAudio();
const $ = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;

const enable = $<HTMLButtonElement>('enable');
const status = $('status');

function setStatus(text: string): void {
  status.textContent = text;
}

async function unlock(): Promise<void> {
  await audio.unlock();
  if (audio.unlocked) {
    enable.textContent = 'AUDIO ON (tap to re-check)';
    enable.classList.add('done');
    setStatus('Audio is running.');
  } else {
    setStatus('Could not start audio. Tap again, and check the phone is not on silent.');
  }
}
enable.addEventListener('click', () => void unlock());

function button(parent: HTMLElement, label: string, onClick: (b: HTMLButtonElement) => void): HTMLButtonElement {
  const b = document.createElement('button');
  b.textContent = label;
  b.addEventListener('click', () => {
    // Any button also unlocks audio, so a forgotten enable tap is not a dead end.
    void unlock().then(() => onClick(b));
  });
  parent.appendChild(b);
  return b;
}

// Volumes
const volumes = { master: 0.8, music: 0.7, sfx: 0.9, crowd: 0.7 };
for (const key of Object.keys(volumes) as (keyof typeof volumes)[]) {
  const row = document.createElement('div');
  row.className = 'row';
  row.innerHTML = `<label>${key}</label><input type="range" min="0" max="1" step="0.05" value="${volumes[key]}"><output>${volumes[key].toFixed(2)}</output>`;
  const input = row.querySelector('input')!;
  const out = row.querySelector('output')!;
  input.addEventListener('input', () => {
    out.textContent = Number(input.value).toFixed(2);
    audio.setVolumes({ [key]: Number(input.value) });
  });
  $('volumes').appendChild(row);
}

const crowdLevel = $<HTMLInputElement>('crowdLevel');
crowdLevel.addEventListener('input', () => {
  const v = Number(crowdLevel.value);
  const level = v < 0 ? -1 : v;
  $('crowdLevelOut').textContent = level < 0 ? 'off' : level.toFixed(2);
  audio.setCrowd(level);
});

// Music: tap to play, tap again to stop.
const trackButtons = new Map<TrackId, HTMLButtonElement>();
for (const id of TRACK_IDS) {
  const b = button($('tracks'), id, () => {
    if (audio.musicTrack === id) audio.stopMusic(300);
    else audio.playMusic(id, { fadeInMs: 150 });
  });
  trackButtons.set(id, b);
}
setInterval(() => {
  for (const [id, b] of trackButtons) b.classList.toggle('on', audio.musicTrack === id);
  ($('meter').firstElementChild as HTMLElement).style.width = `${Math.round(audio.level() * 100)}%`;
}, 80);

for (const cue of CROWD_CUES) button($('cues'), cue, () => audio.crowd(cue as CrowdCue, 1));

for (const id of SFX_IDS) button($('sfx'), id, () => audio.sfx(id as SfxId));

button($('allSfx').parentElement!, 'Stop music + crowd', () => {
  audio.stopMusic(200);
  crowdLevel.value = '-0.1';
  $('crowdLevelOut').textContent = 'off';
  audio.setCrowd(-1);
});

$('allSfx').addEventListener('click', () => {
  void unlock().then(() => {
    SFX_IDS.forEach((id, i) => setTimeout(() => audio.sfx(id as SfxId), i * 700));
  });
});
$('pitchRun').addEventListener('click', () => {
  void unlock().then(() => {
    for (let i = 0; i < 6; i++) setTimeout(() => audio.sfx('batClean', { pan: (i - 2.5) / 3 }), i * 450);
  });
});
