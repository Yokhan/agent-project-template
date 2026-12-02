# Claude Code Guide
<!-- Template Version: 7.1.0 -->

Symmetrical, lean entrypoint for Claude Code. Follows the exact same frontier-model-first invariants as `AGENTS.md` (read `AGENTS.md` as the primary contract).

## Shared Infrastructure

- **Core rules:** `AGENTS.md` (single source of truth across Antigravity, Claude Code, and Codex CLI).
- **Skills (on demand):** `.agents/skills/*/SKILL.md` — load only the skill relevant to the current task.
- **Hooks:** `.claude/settings.json` invokes the unified cross-platform Node.js hook engine (`node scripts/run-hook.mjs --runtime claude --mode core`) — zero Bash/WSL fragility on Windows.
- **CLI helpers:** `node scripts/tpl.mjs <validate|drift|test|setup|sync|lock|fleet|retro|writing-library>`.

## Project Context Files

- `PROJECT_SPEC.md` — concise product scope, properties, and explicit exclusions.
- `tasks/pinboard.md` — compact (≤60 lines) active decisions, accepted artifacts, and explicit user bans.
- `tasks/current.md` — active wave/task handoff (≤100 lines; older waves archived in `tasks/history/`).
- `docs/accepted-locks.json` — Golden Locks protected by PreToolUse hook.
- `infra/servers.json` — server/domain inventory (for projects with deployments).

## Claude-Specific Execution Notes

- Keep planning proportional: act directly on small edits; plan and use an independent read-only subagent verifier on M+/high-risk waves.
- Prefer fast/lightweight subagents for read-only exploration, log scanning, and independent verification; keep integration in the main thread.
- Never self-certify UI, game, or deployment changes without real runtime evidence.
- Project-owned customizations belong in `project-*` files/skills and `docs/accepted-locks.json` so template sync never overwrites them.
