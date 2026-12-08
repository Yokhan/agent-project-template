# {{PROJECT_NAME}} — Agent Instructions
<!-- Template Version: 7.6.0 -->

Project-owned rules for **Antigravity (Gemini)**, **Claude Code**, and **Codex CLI**.
Global invariants, hooks, and shared skills come from the Global Hub (`~/.yokhan-agent` / `yokhan-core` plugin) — no template scripts are copied into this repo.

## Stack & Commands

- **Stack:** _(fill in: language, framework, package manager)_
- **Dev:** _(e.g., `npm run dev`)_
- **Test:** _(e.g., `npm test`)_
- **Build:** _(e.g., `npm run build`)_
- **Drift / Links check:** `node ~/.yokhan-agent/scripts/tpl.mjs drift` / `links`

## Project-Specific Rules

- Preserve `tasks/pinboard.md` (≤60 lines): record active decisions, accepted outputs, and explicit user bans.
- Protect user-accepted screens/files in `docs/accepted-locks.json` (`node scripts/tpl.mjs lock add <path> --reason "..."`).
- Declare linked sibling repos / shared asset or design-system mirrors in `.agents/linked-projects.json` and check them with `node scripts/tpl.mjs links` before finishing.
- Keep project-specific workflows in `.agents/skills/project-*/SKILL.md` and live feedback adaptations in `.agents/skill-overrides/*.json` (`tpl.mjs evolve record`; never overwritten by template sync).
- Verify real runtime behavior before claiming work is done; never leave subagents hanging.
- On Windows PowerShell: write multi-line scripts to scratch `.mjs`/`.ps1` files instead of inline `node -e`; never assume `bash` is in `PATH`.
