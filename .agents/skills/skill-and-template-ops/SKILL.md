---
name: skill-and-template-ops
description: Create or refine project-* skills and hooks, prune dead engineering prose into lints/tests, update projects safely, run agy-retro telemetry, and audit the project fleet.
---

# Skill & Template Operations

Use when authoring `project-*` skills, auditing/pruning engineering prose, updating projects from `agent-project-template`, or running retrospectives.

## Authoring & Pruning Engineering Rules/Skills

- Place project-specific workflows in `.agents/skills/project-<name>/SKILL.md` (untouched by template sync); put bulky tables/scripts in `references/` or `scripts/`.
- Before adding or keeping engineering prose in `AGENTS.md` or SE skills, classify every claim:
  1. **Restates code/types or existing hooks** → delete.
  2. **Mechanically enforceable** (encoding, secrets, naming, schema, DS hex ban, cross-project mirrors) → move into a linter/test/hook, then delete the prose.
  3. **Irreducible judgment call** (taste, copywriting/voice, narrative, Keep-List, UX tradeoffs) → keep concise.
- Use `agy-retro` or transcript scans to spot unused SE docs/skills; reserve multi-replicate blinded ablation evals for major template redesigns (`v7 -> v8`), not routine tweaks.

## Template Maintenance CLI (`node scripts/tpl.mjs`)

- `validate` / `drift` / `links` / `test` — verify structure, budgets, encoding, linked repos, and automated suite.
- `install-global [--rollback]` — install/update Zero-Copy Global Hub (`~/.yokhan-agent`, Antigravity plugins, Claude, Codex).
- `setup <dir> [--visual] [--deploy] [--standalone]` — bootstrap a clean project.
- `sync <template-dir> <project-dir> --plan-file <outside.json> [--apply]` — safe digest-bound update for standalone repos.
- `lock add <path> --reason "..."` — add Golden Lock protection.
- `fleet` / `retro --days 7` — fleet health and real transcript telemetry (Friction Rate, Command Errors, Compactions).
- `evolve record|list|prune|distill` — evolve per-project mutable overlays (`.agents/skill-overrides/<skill>.json`, protected from weakening core invariants) and distill cross-project lessons from `~/.yokhan-agent/logs/lessons-journal.jsonl` + hook telemetry into global template upgrades (promote patterns proven across `>=2` projects or `>=3` occurrences; prune local duplicates after promotion).
