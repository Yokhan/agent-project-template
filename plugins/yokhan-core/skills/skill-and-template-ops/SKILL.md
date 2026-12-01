---
name: skill-and-template-ops
description: Create or refine project-* skills and hooks, update projects to newer template versions safely, run weekly agy-retro telemetry, and audit the project fleet.
---

# Skill & Template Operations

Use when maintaining `project-*` skills, updating projects from `agent-project-template`, or running cross-project retrospectives.

## Authoring Project Skills (`project-*`)

- Place project-specific workflows in `.agents/skills/project-<name>/SKILL.md` — template sync never touches `project-*` paths.
- Keep `SKILL.md` concise and focused on **non-obvious project procedures, style contracts, and verification commands** (never restate generic coding advice the frontier model already knows).
- Put bulky reference tables or scripts in `references/` or `scripts/` inside the skill folder.

## Template Maintenance CLI (`node scripts/tpl.mjs`)

- `node scripts/tpl.mjs validate` — validate template structure, hooks, skills, budgets, and text policy.
- `node scripts/tpl.mjs drift` — check hot-memory size, golden locks, lessons count, secrets, and encoding.
- `node scripts/tpl.mjs setup <dir> [--visual] [--deploy]` — create a clean v7 project in <5s.
- `node scripts/tpl.mjs sync <template-dir> <project-dir> --plan-file <outside.json> [--apply]` — safe digest-bound update with rollback backup.
- `node scripts/tpl.mjs lock add <path> --reason "..."` — protect an accepted file with Golden Lock.
- `node scripts/tpl.mjs install-plugins` — install/sync `yokhan-core` and `yokhan-visual-qa` into `~/.gemini/config/plugins/`.
- `node scripts/tpl.mjs fleet` — inspect health across all Antigravity projects.
- `node scripts/tpl.mjs retro --days 7` — compute real Friction Rate, Command Error Rate, Compactions, and lesson candidates from local Antigravity transcripts.
