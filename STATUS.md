# Silly Point: build status

Live: https://ankuranwekar-dev.github.io/silly-point/ · Plan: `PLAN.md` · Conventions: `CLAUDE.md`

| ID | Task | Owner | State |
|---|---|---|---|
| W0 | Scaffold, contracts, CI, Pages | orchestrator | ✅ done |
| T1 | Rules engine (`src/sim/rules`) | Sonnet | ✅ merged (296 rules tests) |
| T2 | Ball physics and contact (`src/sim/physics`) | Sonnet | ✅ merged (contact targets met) |
| T3 | Teams, players, grounds, commentary (`src/data`) | Sonnet | ✅ merged (192 players, 467 lines) |
| T4 | Engine runtime and controls (`src/engine`) | Sonnet | ✅ merged (incl. phone touch-layout fix) |
| T5 | Characters and art (`src/art`) | Sonnet | ✅ merged first pass (polish in T5b) |
| T6 | Audio (`src/audio`) | Sonnet | ✅ merged (levels measured; still needs a human listen) |
| T7 | Delivery view and Nets | Sonnet | ✅ merged (played by touch and keys in headless Chromium) |
| T5b | Overhead field art, grounds, landmarks, logos, trophy, character polish | Sonnet | ✅ merged |
| A | **Milestone A: Ankur playtests Nets** | Ankur | ▶️ ready to play |
| T8–T11 | Field view, AI and quick sim, broadcast, match flow | — | |
| B | **Milestone B: full one-day match** | — | |
| T12–T15 | Menus, Test, World Cup, phone/PWA | — | |
| T16–T17 | End-to-end tests, balance | — | |
| C | **Milestone C: v1.0** | — | |

## Decisions log
- 2026-12-11: Name **Silly Point**; public repo `ankuranwekar-dev/silly-point`; Pages via Actions.
- 2026-12-11: Replay cameras for v1 reuse the delivery and overhead views (no side-on
  character art). A side-on camera stays in the backlog.
- 2026-12-11: Rules (T1): `MatchState` holds ids only. The UI passes display names to
  `scorecard()`. Test-match session breaks are shown by the match controller, which calls
  `advanceClock()`; `applyBall` refuses to bowl until then.
- 2026-12-11: Known rules gap: a boundary from overthrows after completed runs scores
  `max(4, runs)`, not runs + 4. `BallOutcome` needs an `overthrowBoundary` flag later.
- 2026-12-11: Data (T3): the broadcaster is "ORBIT 8"; the commentators are Walter Ashgrove
  (veteran) and Rocco Delaney (excitable). Orchestrator renamed one Sri Lankan player away
  from a real political family's surname.
- 2026-12-11: Phone layout: when touch controls show, the picture drops one integer scale so
  the controls sit fully in the side gutters (iPhone → 4x). Overlay only on 16:9 phones.
- 2026-12-12: Physics (T2): orchestrator cut spin turn (`turnBase` 4.0 → 1.8). A stock
  off-break on a flat pitch now turns about 0.4 m, not 1 m (which was a leg-side wide).
- 2026-12-12: Balance items for T17: bowled is rare next to LBW (pad model); a bouncer
  only reaches about 1.3 m at the batter (should be 1.5–1.8 m); stumpings are rare.
- 2026-12-12: Ankur sent a ROM of the inspiring game and asked for it "to the T". We
  copy nothing from it (no assets, music, screens or text). Mechanics he describes are fine.
- 2026-12-12: Audio levels measured with `tools/audiocheck.ts` (headless recording, WAVs
  and spectrograms in `tools/out/audio/`): nothing clips, tracks are within 1.5 dB of each
  other. The crowd was about 10 dB too quiet, so its bus trim went from 0.6 to 1.6.
- 2026-12-12: Trophy redesigned: the first version (a gold ball on three stump-like
  columns) was too close to the real World Cup trophy. It is now a two-handled silver cup.
- 2026-12-12: Field view (T8) draws with `yUp: true`: the striker is at the top of the
  screen, so left/right match the delivery view. The landmark sits behind the striker.
- Playtest question for Milestone A: the plan maps D-pad ↑ to "straight", but from the
  camera behind the bowler a straight drive travels DOWN the screen. Check it feels right.
- 2026-12-12: T7 known gaps for later tasks: a ball hit into the field is only estimated
  until T8; the bowler keeps a ball in hand after release (art); keeper/slip stand-ins;
  the result card shows after every ball hit into the field.
