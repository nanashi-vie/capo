# Project guidelines

## Git commits
- Follow Conventional Commits: `<type>(<scope>): <description>`
  (types: feat, fix, docs, refactor, test, chore, ci, build, perf, style).
- Write the entire commit message (subject and body) in English, even if the conversation is in Vietnamese.
- Imperative mood, lowercase after the colon, no trailing period, subject <= 72 chars.

## Project index

Capo: a multi-tool orchestrator (`capo`) plus a viewer (`capo view`, not built yet) that shows its progress as a themed 3D scene. Project-level names never depend on a theme.
The orchestrator (project 1) is implemented in `src/`; the viewer (project 2) has design docs only, plus throwaway previews in `prototypes/` (not committed). Docs are written in Vietnamese.

### Layout
- `CLAUDE.md`: project guidelines and this index. Keep the index in sync when files are added, moved or removed.
- `LICENSE`: project license.
- `package.json`, `tsconfig.json`, `vitest.config.ts`: TypeScript/Node >= 20 project; `npm test`, `npm run build`.
- `README.md`: plan input format, commands, how to add tools.
- `src/`: orchestrator source (paths, plan, state, scheduler, git, guard, adapters, activity, worker, review, orchestrator, cli). Built-in tool definitions in `src/adapters/builtin/`.
- `tests/`: vitest tests, one file per source file, helpers in `tests/helpers/`, fake tool in `tests/fixtures/`, and a stand-in for `osascript` in `tests/fixtures/bin/` (first in `PATH`, so tests show no notifications).
- `skills/capo-plan/`: add-on skill that tells the planner how to format plans for `capo`.
- `.claude/settings.json`: Claude Code project settings (commit/PR attribution disabled).
- `docs/superpowers/specs/`: approved or draft designs, named `YYYY-MM-DD-<topic>-design.md`.
- `docs/superpowers/plans/`: implementation plans, named `YYYY-MM-DD-<topic>.md`.

### Docs
| File | What it is | Status |
|------|-----------|--------|
| `docs/superpowers/specs/2026-11-23-orchestrator-design.md` | Design of the `capo` orchestrator: takes an approved plan, runs each task with a chosen tool (Claude Code, Codex, Gemini CLI, OpenCode) in its own worktree, reviews with the strongest model, merges into `feat/<task>`, waits for approval before merging to `dev` | Approved (project 1, built first) |
| `docs/superpowers/specs/2026-11-24-tool-adapters-design.md` | Adapter layer revision: tools are JSON definition files (repo, `~/.config/capo/tools/`, built-in), built-ins are `claude` and `agy`, accounts are definitions that `extends` another, isolation must be verified by `capo tool check` | Approved (overrides the adapter parts of the orchestrator design) |
| `docs/superpowers/plans/2026-11-23-orchestrator.md` | Implementation plan for the orchestrator (TypeScript, Node >= 20, vitest, no runtime deps); updated for declarative tool adapters | Implemented |
| `docs/superpowers/specs/2026-12-31-rename-capo-design.md` | Renames the whole project from `konoha` to `capo` (command, package, `.capo/`, `~/.config/capo/`, skill, docs, repo); the project name must not depend on any theme. Done before the viewer | Implemented |
| `docs/superpowers/plans/2026-12-31-rename-capo.md` | Implementation plan for the `konoha` to `capo` rename | Implemented |
| `docs/superpowers/specs/2026-12-03-new-chafford-design.md` | Design of the viewer (project 2), `capo view`: a swappable-theme 3D Three.js scene, first theme is the New Chafford football stadium; maps orchestrator events, a new `worker_activity` stream and Claude chat transcripts to players, opponents and phases | Approved; section 7 (events in `capo`) implemented, the viewer is not |
| `docs/superpowers/plans/2027-01-01-capo-events.md` | Implementation plan for section 7 of the New Chafford design: typed event details, worker activity from tool streams, test and review events in `capo` (no viewer code) | Implemented |
| `docs/superpowers/specs/2026-11-23-workflow-town-design.md` | First draft of the village (isometric 2D, Naruto / Old Trafford themes) | Superseded by the New Chafford design |

### Key relationships
- The viewer reads the orchestrator's event log, so the orchestrator comes first.
- Orchestrator state lives in `.capo/` of the target repo, not in this repo.
- Workers never use permission-bypass flags; see Global Constraints in the plan.
