# Silly Point: build status

Live: https://ankuranwekar-dev.github.io/silly-point/ · Plan: `PLAN.md` · Conventions: `CLAUDE.md`

| ID | Task | Owner | State |
|---|---|---|---|
| W0 | Scaffold, contracts, CI, Pages | orchestrator | ✅ done |
| T1 | Rules engine (`src/sim/rules`) | Sonnet | 🔨 in progress |
| T2 | Ball physics and contact (`src/sim/physics`) | Sonnet | 🔨 in progress |
| T3 | Teams, players, grounds, commentary (`src/data`) | Sonnet | 🔨 in progress |
| T4 | Engine runtime and controls (`src/engine`) | Sonnet | 🔨 in progress |
| T5 | Characters and art (`src/art`) | Sonnet | 🔨 in progress |
| T6 | Audio (`src/audio`) | Sonnet | 🔨 in progress |
| T7 | Delivery view and Nets | — | waiting on T2, T4, T5, T6 |
| A | **Milestone A: Ankur playtests Nets** | — | |
| T8–T11 | Field view, AI and quick sim, broadcast, match flow | — | |
| B | **Milestone B: full one-day match** | — | |
| T12–T15 | Menus, Test, World Cup, phone/PWA | — | |
| T16–T17 | End-to-end tests, balance | — | |
| C | **Milestone C: v1.0** | — | |

## Decisions log
- 2026-12-11: Name **Silly Point**; public repo `ankuranwekar-dev/silly-point`; Pages via Actions.
- 2026-12-11: Replay cameras for v1 reuse the delivery and overhead views (no side-on
  character art). A side-on camera stays in the backlog.
