# Claude Code Guide
<!-- Template Version: 7.5.0 -->

Inherits `AGENTS.md` (single source of truth). Claude Code-specific wiring:

- **Skills & Hooks:** load `.agents/skills/*/SKILL.md` on demand; `.claude/settings.json` runs the unified cross-platform Node.js hook engine (`run-hook.mjs --runtime claude --mode core`).
- **CLI helpers:** `node scripts/tpl.mjs <validate|drift|links|test|setup|sync|lock|fleet|retro|install-global|writing-library|asset-verdict>`.
- **Project files:** `PROJECT_SPEC.md`, `tasks/pinboard.md` (≤60 lines), `tasks/current.md` (≤100 lines), `docs/accepted-locks.json`, `infra/servers.json`. Keep project overlays in `project-*` paths so sync never overwrites them.
- **Execution:** follow `AGENTS.md` Verification Tiers (fast targeted checks on Tier 1–2; full verification + read-only verifier once at the end of Tier 3 waves/releases). Use fast subagents for read-only discovery/tests/bounded edits and parallel fan-out for 2–4 independent lanes.
