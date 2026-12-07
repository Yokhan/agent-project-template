# Release v7.4.0 — Zero Hook Spam, Subagent Isolation, Single-Spawn & Preventive Mojibake Guard

**Date:** 2026-12-07

Built directly from the two-pass forensic audit of **684 real Antigravity sessions (Dec 3–7)** and **51 fleet projects** ([audit-report.md](audit-report.md), [fix-plan.md](fix-plan.md)).

## What Changed

1. **Zero Compaction / "Fresh Chat" Spam:**
   - Removed `CHAT HYGIENE NOTE` ("suggest continuing in a fresh chat") from `hook-core.mjs` and `AGENTS.md` (eliminated 37 nagging injections per 48h).
   - Rewrote `detectNewCompaction()` to delta-read only newly appended bytes of `transcript.jsonl` (zero 30 MB full-file loads on `PreInvocation`, zero duplicate checkpoint fires).
2. **Main-Chat vs Subagent Isolation + Strict `state.touched` Honesty Gate:**
   - Added `detectSubagentSession()` (reads first 2 KB of `transcript.jsonl` in <0.5ms): skips `SessionStart` pinboard dumps, `HONESTY SELF-AUDIT GATE`, and advisory `CROSS-PROJECT SYNC` inside subagents.
   - Expanded `READ_ONLY_CMD_RE` (`npm test`, `vitest`, `tsc`, `cargo test|check`, `pytest`, `rg`, `Get-Item`, `tpl.mjs validate|drift|links|fleet|retro|doctor`) and excluded build/cache/worktree dirs from dirty snapshots.
   - `HONESTY SELF-AUDIT GATE` now counts strictly `state.touched` files authored by this chat (eliminating the 348/290/172-file build-artifact runaway).
3. **Single Node.js Process per Hook Event:**
   - Unified Antigravity hook execution into `yokhan-core` (`--mode both`) and emptied `yokhan-visual-qa/hooks.json` (`{}`) while preserving visual skills — cuts per-tool process spawns in half.
4. **High-Signal Visual QA (`visual-qa-core.mjs`):**
   - Ignored `.user_uploaded`, `browser_evidence`, `tmp`, `renders`, and diagnostic filename patterns (`step*`, `crop*`, `render*`, `turntable*`, `debug*`, `clay*`, `overlay*`).
   - Bounded image tracking to a 5-minute window after `generate_image`/`image-generator`; compacted `PreInvocation` message from 15 lines to 3 lines; `Stop` allows discussion of already-inspected images while `PreToolUse` still blocks shipping unapproved assets into `src/assets/`.
5. **Preventive Mojibake Guard + Broader File Coverage (`text-policy.mjs` & `hook-core.mjs`):**
   - Added Windows PowerShell 5.1 CP866-decoded UTF-8 detection and full CP1251-decoded UTF-8 multi-pair detection (preserving valid Russian typography like `СССР…`, `НДС—`, `Рёбра`).
   - Expanded `TEXT_EXTS` to `.py`, `.rs`, `.kt`, `.kts`, `.java`, `.scss`, `.vue`, `.svelte`, `.wgsl`, `.glsl`, `.gd`, `.cs`, `.cpp`, `.h`.
   - Added preventive `PreToolUse(write_file|edit_file)` mojibake denial before corrupted text hits disk.
6. **Proactive Signposts, Clean Cross-Sync & Real Observability:**
   - `SessionStart` (main chats only) surfaces 1-line reminders when `.agents/art-style-contract.json` or `.storybook`/`tokens.css` exist.
   - `stalePinboard` compares `git log -1 --format=%ct -- tasks/pinboard.md` vs `HEAD`.
   - `watchOnly` links in `.agents/linked-projects.json` no longer block `Stop` by default (deterministic `mirrors`/`references`/`checkScript` remain hard gates; `strictAdvisory: true` enables opt-in reminders).
   - Added lightweight 1 MB ring-buffer telemetry (`~/.yokhan-agent/logs/hook-telemetry.jsonl`), `node scripts/tpl.mjs doctor`, `install-global --check`, and upgraded `agy-retro.mjs` (main vs subagent split + hook counters).
7. **UX/Visual Skill Upgrades & Repo Hygiene:**
   - Updated `deep-product-audit`, `ux-browser-audit`, `design-system-guard`, and `visual-asset-qa` (project-focus viewports, post-CTA destination proof, dev-auth hygiene, color restraint, peer token uniformity, relight preservation).
   - Added `.gitattributes` (`eol=lf`), aligned `check-drift.mjs` budgets, and stabilized CLI latency test with median-of-3 warm runs.

## Hook SLA (Standard for v7.4+)

- **Signal-to-Noise:** `>= 80%` (zero advisory spam in subagents, zero compaction nags).
- **Process Spawns:** `1` Node.js process per hook event.
- **Latency:** median hook CLI roundtrip `< 150ms` on Windows (`< 500ms` CI ceiling).
- **Zero Mojibake Escapes:** preventive `PreToolUse` + `Stop` coverage across all supported text extensions.
