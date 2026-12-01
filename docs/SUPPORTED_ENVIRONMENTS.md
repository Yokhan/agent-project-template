# Supported Environments (v7.0.0)

## Required

- **Node.js 20+** (tested on Node.js 24.x) — pure ESM, zero external npm dependencies for core template scripts and hooks.
- **Git**

## Supported Agent Runtimes

- **Antigravity (primary):** native `.agents/hooks.json`, `.agents/skills/`, `AGENTS.md` + `GEMINI.md`, and global plugins (`yokhan-core`, `yokhan-visual-qa`).
- **Claude Code:** symmetrical `.claude/settings.json` -> `scripts/run-hook.mjs --runtime claude`, `CLAUDE.md`, shared `.agents/skills/`.
- **Codex CLI:** symmetrical `.codex/hooks.json` -> `scripts/run-hook.mjs --runtime codex`, `.codex/config.toml` (user-owned models/effort), shared `.agents/skills/`.

## Supported Operating Systems

- **Windows (PowerShell / cmd):** first-class support — **no Git Bash, WSL, or Python required**.
- **macOS & Linux:** identical Node.js commands (`node scripts/tpl.mjs <cmd>`).
