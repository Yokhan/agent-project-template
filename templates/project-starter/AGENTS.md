# {{PROJECT_NAME}} — Agent Instructions
<!-- Template Version: 7.1.3 -->

Project-owned rules for **Antigravity (Gemini)**, **Claude Code**, and **Codex CLI**.
Global invariants and core skills come from the `yokhan-core` plugin (or `.agents/skills/`).

## Stack & Commands

- **Stack:** _(fill in: language, framework, package manager)_
- **Dev:** _(e.g., `npm run dev`)_
- **Test:** _(e.g., `npm test`)_
- **Build:** _(e.g., `npm run build`)_
- **Drift check:** `node scripts/tpl.mjs drift`

## Project-Specific Rules

- Preserve `tasks/pinboard.md` (≤60 lines): record active decisions, accepted outputs, and explicit user bans.
- Protect user-accepted screens/files in `docs/accepted-locks.json` (`node scripts/tpl.mjs lock add <path> --reason "..."`).
- Declare linked sibling repos / shared asset or design-system mirrors in `.agents/linked-projects.json` and check them with `node scripts/tpl.mjs links` before finishing.
- Keep project-specific workflows in `.agents/skills/project-*/SKILL.md` (never overwritten by template sync).
- Verify real runtime behavior before claiming work is done; never leave subagents hanging.
- On Windows PowerShell: write multi-line scripts to scratch `.mjs`/`.ps1` files instead of inline `node -e`; never assume `bash` is in `PATH`.
