# Agent Project Template — Product Spec (v7.0.0)

## What It Is & Who It Serves

An internal engineering & creative-production infrastructure template for teams working across multiple projects with frontier AI agents (**Antigravity / Gemini**, **Claude Code**, **Codex CLI**). It keeps projects fast to bootstrap, protects accepted work from regressions, preserves decisions across context compactions, and catches visual/runtime defects before the user sees them.

## Core Properties (Testable)

| ID | Property | How We Verify |
| :--- | :--- | :--- |
| P1 | 1-command cross-platform bootstrap (<5s, zero `bash`) | `node scripts/tpl.mjs setup <tmp>` + drift check passes |
| P2 | Unified fast hooks across Antigravity, Claude, Codex | `node scripts/tpl.mjs test` exercises all 3 runtime protocols |
| P3 | Compaction anti-amnesia (`tasks/pinboard.md` rehydration) | Hook test verifies silent normal turns + single re-inject after `CHECKPOINT` |
| P4 | Golden Lock regression protection (`docs/accepted-locks.json`) | Hook test verifies `ask` decision when editing locked paths |
| P5 | Visual/Asset Critical QA & Style-DNA gates (`yokhan-visual-qa`) | Hook test verifies blocked shipping until `read_file` + `PASS` verdict |
| P6 | Safe digest-bound sync & rollback | Sync test verifies preview, conflict detection, apply, and byte-exact rollback |
| P7 | Honest telemetry & fleet visibility | `fleet-audit.mjs` and `agy-retro.mjs` run cleanly on real local state |

## Explicit Non-Goals

- Model-specific babysitting quotas (Sol/Luna/Astra split counters, forced byte-hash reading ledgers).
- Shipping product-specific UI/telemetry code inside the template core.
- Mandatory Bash/WSL or Python toolchains on Windows.
- Blindly overwriting project-owned files or secrets.
