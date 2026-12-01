# Current Task — v7.0.0 Unified Frontier Template

- **Branch:** `v7.0.0` (branched from immutable `v6.4.3`; prior working tree preserved on `archive/pre-v7-20261201`)
- **History archive:** `tasks/history/v6-current-archive.md`

## Scope
1. Prune legacy v6 bloat (660 files / 156 scripts -> lean ~55-file pure Node.js core).
2. Unified hook engine (`scripts/run-hook.mjs`) for Antigravity, Claude Code, and Codex CLI.
3. 12 high-signal runtime-agnostic skills in `.agents/skills/`.
4. Local Antigravity plugins `plugins/yokhan-core/` and `plugins/yokhan-visual-qa/` installed into `~/.gemini/config/plugins/`.
5. Telemetry (`scripts/agy-retro.mjs`), Fleet Dashboard (`scripts/fleet-audit.mjs`), and full automated test suite (`scripts/test-template.mjs`).
