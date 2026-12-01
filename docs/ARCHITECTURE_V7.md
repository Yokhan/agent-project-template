# Architecture v7.0.0

## Design Philosophy: Frontier-Model-First

Frontier models (Gemini 4 Neon, Claude Opus/Sonnet, GPT-6+) do not need 500 files of micro-managed checklists or CLI task routers. They fail in **specific, repeatable ways** that require deterministic external guardrails:

1. **Author blindness on visuals/assets** -> `yokhan-visual-qa` forces `read_file` inspection + explicit verdict + independent `visual-critic` (`flash`).
2. **Self-certification without runtime proof** -> `independent-verifier` skill separates execution from acceptance.
3. **Accidental regressions on accepted artifacts** -> `docs/accepted-locks.json` (Golden Lock) triggers `ask` in `PreToolUse`.
4. **Compaction amnesia in long sessions** -> `tasks/pinboard.md` (≤60 lines) is auto-injected at `SessionStart` and immediately after `CHECKPOINT`.
5. **Windows PowerShell quoting & missing `bash`** -> 100% pure Node.js CLI (`scripts/tpl.mjs`) and unified hook runner (`scripts/run-hook.mjs`).
6. **Zero feedback loop** -> `scripts/agy-retro.mjs` extracts real Friction Rate and failure patterns directly from local transcripts.

## Two-Layer Delivery Model

1. **Global Antigravity Plugins (`plugins/yokhan-core`, `plugins/yokhan-visual-qa`):**
   - Installed into `~/.gemini/config/plugins/` via `node scripts/tpl.mjs install-plugins`.
   - Delivers universal rules, core hooks, and 12 high-signal skills to every workspace instantly without syncing hundreds of files per repo.
2. **Thin Project Layer (<15 files per repo):**
   - `AGENTS.md` (≤40 lines), `GEMINI.md`, `CLAUDE.md`, `PROJECT_SPEC.md`
   - `tasks/pinboard.md`, `tasks/current.md`, `tasks/lessons.md`
   - `docs/accepted-locks.json`, optional `.agents/visual-qa.json`, optional `infra/servers.json`
   - Project-specific workflows in `.agents/skills/project-*/SKILL.md`
   - Symmetrical local hook configs (`.agents/hooks.json`, `.claude/settings.json`, `.codex/hooks.json`) calling `scripts/run-hook.mjs` for teams using Claude Code, Codex CLI, or standalone repos.
