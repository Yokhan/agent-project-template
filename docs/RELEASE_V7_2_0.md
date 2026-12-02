# Release v7.2.0 — Zero-Copy Global Hub Architecture

## Summary
Eliminates copying template runtime scripts and hook configs across dozens of project repositories:

1. **One Global Hub (`node scripts/tpl.mjs install-global` -> `~/.yokhan-agent/`):**
   - Stages validated scripts, skills, and core rules into `~/.yokhan-agent/` (with automatic backup in `~/.yokhan-agent.prev/` and 1-command `--rollback`).
   - **Antigravity (Google):** installs `~/.gemini/config/plugins/{yokhan-core,yokhan-visual-qa}`.
   - **Claude Code:** installs skills in `~/.claude/skills/`, managed rules block in `~/.claude/CLAUDE.md`, and non-destructively merges hooks into `~/.claude/settings.json` (preserving user plugins/theme/other hooks).
   - **Codex CLI (GPT):** installs skills in `~/.codex/skills/`, managed rules block in `~/.codex/AGENTS.md` (preserving personal & Orca rules), and non-destructively merges hooks into `~/.codex/hooks.json` (preserving Orca hooks).
2. **Zero-Copy projects by default (`scripts/setup-project.mjs`):**
   - New projects contain ONLY project-specific files (`AGENTS.md`, `GEMINI.md`, `PROJECT_SPEC.md`, `tasks/*`, `docs/accepted-locks.json`, `.agents/linked-projects.json`, optional `--visual`/`--deploy`, and `.template-manifest.json` with `"mode": "global-hub"`).
   - External/standalone repos can still opt into local script copies via `--standalone`.
3. **Fleet Audit Global Hub awareness (`scripts/fleet-audit.mjs`):**
   - Reports `Hub` status (`G` = global-hub, `L` = local standalone) cleanly across all projects.
