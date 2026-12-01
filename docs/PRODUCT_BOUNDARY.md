# Product Boundary (v7.0.0)

## Template-Owned (Updated by `sync-template.mjs` or Plugins)

- `plugins/yokhan-core/`, `plugins/yokhan-visual-qa/`
- `.agents/hooks.json`, `.claude/settings.json`, `.codex/hooks.json`, `.codex/config.toml`
- `scripts/run-hook.mjs`, `scripts/lib/*`, `scripts/tpl.mjs`, `scripts/golden-lock.mjs`, `scripts/asset-qa-verdict.mjs`, `scripts/check-drift.mjs`, `scripts/writing-library.mjs`
- Base `.agents/skills/*` (non-`project-*` skills, when installed locally)

## Project-Owned (Never Overwritten by Sync)

- `AGENTS.md`, `GEMINI.md`, `CLAUDE.md`, `PROJECT_SPEC.md`
- `src/`, `brain/`, `tasks/*` (`pinboard.md`, `current.md`, `lessons.md`, `history/*`)
- `docs/accepted-locks.json`, `infra/servers.json`
- `.agents/visual-qa.json`, `.agents/art-style-contract.json`
- All `project-*` skills, scripts, and overlays

## Maintainer-Only (Not Shipped to Child Projects)

- `templates/`
- `scripts/setup-project.mjs`, `scripts/sync-template.mjs`, `scripts/validate-template.mjs`, `scripts/test-template.mjs`, `scripts/install-plugins.mjs`, `scripts/fleet-audit.mjs`, `scripts/agy-retro.mjs`
- `tasks/history/v6-current-archive.md`
