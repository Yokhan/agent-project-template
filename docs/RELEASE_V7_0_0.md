# Release v7.0.0 — Unified Frontier-Model Template

## Why v7.0.0

An audit of `v6.4.3` and 24 real Antigravity conversations across 18 projects exposed three systemic problems:
1. **Dead hooks in Antigravity:** 17/18 projects lacked `.agents/hooks.json`; legacy `.codex/` and `.claude/` hooks never ran in Antigravity.
2. **Broken runtime & Windows fragility:** a calendar expiration in `writing-reference-registry.json` (`google-developer-style` > 120 days) crashed `codex-route-task.js` and `codex-hooks.js`; inline `=>` in `.codex/hooks.json` created garbage files on Windows `cmd /c`; `bash` helpers failed in PowerShell.
3. **Massive overhead for frontier models:** 660 files, 156 scripts, 80 duplicate skills (32 of 47 `codex-*` never opened once), and Sol/Luna/Astra babysitting rules were misaligned with real friction (visual/asset QA blindness, DS drift, Golden regressions, compaction amnesia, and missing independent verification).

## Key Changes

- **Pruned ~85% of template surface:** unified on 12 high-signal skills in `.agents/skills/`, lean `AGENTS.md` (≤100 lines), symmetrical `GEMINI.md` and `CLAUDE.md`, and pure Node.js scripts (`scripts/tpl.mjs`).
- **One cross-platform hook engine (`scripts/run-hook.mjs`):** powers Antigravity, Claude Code, and Codex CLI with safety guards, Golden Locks (`docs/accepted-locks.json`), `CHECKPOINT` compaction rehydration (`tasks/pinboard.md`), and UTF-8/LF `Stop` validation.
- **Two Antigravity plugins (`plugins/yokhan-core`, `plugins/yokhan-visual-qa`):** install globally once via `node scripts/tpl.mjs install-plugins` to protect all projects immediately.
- **Honest observability:** added `scripts/fleet-audit.mjs` (portfolio health) and `scripts/agy-retro.mjs` (weekly Friction Rate & failure analysis).

## Migrating From v6.x

1. Historical v6.4.3 stays intact on tag `v6.4.3`.
2. Run `node scripts/tpl.mjs install-plugins` to activate `yokhan-core` and `yokhan-visual-qa` globally in Antigravity.
3. In existing projects, add `tasks/pinboard.md` and `docs/accepted-locks.json`, or run `node scripts/tpl.mjs sync` with a reviewed preview plan.
