# Silly Point: working conventions

Silly Point is a 2D pixel-art cricket game for the browser, presented as a 90s TV
broadcast. `PLAN.md` is the design and build plan; `STATUS.md` is the task board.
Read the parts of `PLAN.md` your task names before you start.

## Commands
| | |
|---|---|
| `npm run dev` | Vite dev server (also serves `labs/*.html`) |
| `npm run check` | typecheck + lint + unit tests. **Must pass before every commit.** |
| `npm run build` | production build to `dist/` (index.html plus every `labs/*.html`) |
| `npm run sheet` / `trajectory` / `calibrate` | Node tools in `tools/` (run with tsx) |

## How builders work (for subagents)
- You work in **your own git worktree** on **your own branch**. Stay inside that
  directory. Never touch the main checkout or another task's worktree, never push,
  never change git config.
- **You own only the folders your brief names.** You may also add files under
  `labs/` and `tools/` if your brief names them. Do not edit anything else: not
  `src/core/`, `package.json`, configs, `PLAN.md`, `STATUS.md` or `CLAUDE.md`.
  - If a contract in `src/core/` is wrong or missing, work around it locally and
    list it under **Contract change requests** in your report.
  - **No new dependencies.** If you think you need one, ask in your report.
    Everything is written by hand: there are no runtime dependencies at all.
- Every module exposes its public API from `src/<area>/index.ts`. Other code imports
  only from there.
- Commit to your branch in small, meaningful commits with plain messages. The
  orchestrator squash-merges your branch.

## Code rules
- TypeScript strict. No `any`. Use type-only imports (`import type`). Named exports.
- **Determinism zone: `src/core/**` and `src/sim/**`.** The lint config enforces it.
  - Use `src/core/dmath.ts` instead of `Math.sin/cos/exp/log/pow/atan2/...`.
  - Use `src/core/rng.ts` (seeded) instead of `Math.random`.
  - No `**` operator, no `Date.now()` or `performance.now()`.
  - No DOM.
  - No iteration over object keys where order could vary by engine; arrays are fine.
  - The same inputs must give bit-identical outputs, so test that.
- **`src/art` and `src/data` must also run in Node** (no DOM), because the Node tools
  use them.
- **Tunable numbers live in one tuning file per module**, e.g.
  `src/sim/physics/tuning.ts`, never scattered as magic numbers.
- Comments explain *why*, not what. Keep files small and focused.

## Tests
- Vitest. Tests sit next to the code as `*.test.ts`.
- No randomness in tests except seeded `createRng(n)`.
- `src/core/testkit.ts` has factories (`makePlayer`, `makeTeam`, `makeGround`,
  `makeBallSetup`, `makeMatchConfig`). Use them instead of inventing your own
  fixtures.
- DOM tests opt in per file with `// @vitest-environment happy-dom`.

## Look at what you make
Anything visual must be **rendered and looked at** before you report it as done:
- Write PNGs under `tools/out/` (git-ignored) and open them with the Read tool.
- `tools/png.ts` is a tiny PNG encoder (`encodePng(PixelImage)`) for Node.
- A bug you can see in a picture is a bug, even if the tests pass.

## Originality (non-negotiable)
- This is an original game. **Never name, quote or imitate any existing cricket video
  game** (title, characters, screens, music, menus) anywhere: code, comments,
  commits or text. For the genre, say "90s console cricket".
- Team names are the real country names. **Every player, commentator, ground, TV
  channel and brand is invented.**
- No national flags and no cricket-board logos.

## Report back (end every task with this, in this order)
1. **Summary**: what you built, in a few lines.
2. **Files**: new or changed files.
3. **Public API**: the exports other tasks will use.
4. **Contract change requests**: anything in `src/core` you needed changed, or "none".
5. **Tests**: the exact command and its result (pass/fail counts). Also confirm
   `npm run check` passes.
6. **Pictures**: paths to the PNGs or screenshots you looked at, and what they show.
7. **Known gaps / shortcuts**: anything unfinished, faked or risky.
8. **Questions** for the orchestrator.
