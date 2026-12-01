# Agent Project Template v7.0.0

Lean, frontier-model-first project infrastructure for **Antigravity (Gemini)**, **Claude Code**, and **Codex CLI**.

Built from an empirical audit of 24 real production chats (1,316 turns, 159 compactions, 18 projects). Version `7.0.0` cuts ~85% of legacy v6 bloat (660 files / 156 scripts / 80 duplicate skills) and replaces prose bureaucracy with fast, deterministic, zero-dependency Node.js hooks and 12 high-signal skills.

## What Changed in v7.0.0

- **Antigravity-first + symmetrical Claude/Codex:** one unified `AGENTS.md` (≤100 lines), thin runtime entrypoints (`GEMINI.md`, `CLAUDE.md`, `.codex/config.toml`), and **one Node.js hook engine** (`scripts/run-hook.mjs`) powering `.agents/hooks.json`, `.claude/settings.json`, and `.codex/hooks.json` with zero `bash` or Python dependencies on Windows.
- **Two Antigravity Plugins (`plugins/`):**
  - `yokhan-core` — lean global rules, safety guard, **Golden Lock** (`docs/accepted-locks.json`), **CHECKPOINT compaction auto-rehydration** of `tasks/pinboard.md`, and UTF-8/LF `Stop` guard.
  - `yokhan-visual-qa` — opt-in critical visual/asset QA gate, Style-DNA & trademark prompt guard, and UI `Stop` design-system check.
- **Zero model babysitting:** removed Sol/Luna/Astra quotas, `codex-turn.js` ledgers, calendar-bomb writing registries, mandatory `managed-temp` wrapping, and 47+33 duplicate skills.
- **Real observability:** `node scripts/tpl.mjs fleet` (3-second health dashboard across all Antigravity projects) and `node scripts/tpl.mjs retro` (Friction Rate, Command Failure Rate, Compactions, and Model Tier Mix from local transcripts).

## Quick Start (100% Node.js, <5 seconds)

```powershell
# 1. Install global Antigravity plugins (yokhan-core + yokhan-visual-qa)
node scripts/tpl.mjs install-plugins

# 2. Bootstrap a new project (thin layer, <15 files)
node scripts/tpl.mjs setup ../my-project --name "My Project" --visual --deploy

# 3. Validate template or check project drift
node scripts/tpl.mjs validate
node scripts/tpl.mjs drift
node scripts/tpl.mjs test

# 4. Inspect portfolio health & weekly friction telemetry
node scripts/tpl.mjs fleet
node scripts/tpl.mjs retro --days 7
```

## Safe Updates (Existing Projects)

```powershell
# Preview exact digest-bound plan (stored outside the project)
node scripts/tpl.mjs sync . ../my-project --plan-file ../my-project-v7.plan.json

# Apply with automatic rollback backup
node scripts/tpl.mjs sync . ../my-project --plan-file ../my-project-v7.plan.json --apply

# Rollback if needed
node scripts/tpl.mjs sync --rollback ../my-project-v7.plan.json.backup ../my-project
```

Project-owned files (`AGENTS.md`, `PROJECT_SPEC.md`, `tasks/*`, `docs/accepted-locks.json`, `infra/servers.json`, `project-*` skills/files) are never overwritten by sync.

## Documentation

- [docs/ARCHITECTURE_V7.md](docs/ARCHITECTURE_V7.md) — unified plugin + thin-repo architecture
- [docs/HOOKS_AND_GATES.md](docs/HOOKS_AND_GATES.md) — hook contracts, latency budgets, Golden Lock, Visual QA
- [docs/PRODUCT_BOUNDARY.md](docs/PRODUCT_BOUNDARY.md) — template-owned vs project-owned ownership
- [docs/SUPPORTED_ENVIRONMENTS.md](docs/SUPPORTED_ENVIRONMENTS.md) — OS, Node.js, and IDE runtimes
- [docs/RELEASE_V7_0_0.md](docs/RELEASE_V7_0_0.md) — v7.0.0 release notes & migration from v6.4.3
