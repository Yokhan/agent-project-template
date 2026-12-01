# Lessons Learned (Cap: 40 active entries)

> Distilled active lessons for `agent-project-template` v7.0.0.
> Historical v2–v6 entries archived in [v6-lessons-archive.md](history/v6-lessons-archive.md).

## Active Entries

### 2026-12-01 — Never throw runtime exceptions on stale external doc dates
- **Symptom:** `writing-reference-registry.json` (`google-developer-style` >120d) crashed `codex-route-task.js`, `codex-hooks.js`, and 5 validator gates across 12+ projects automatically by calendar date.
- **Cause:** Freshness metadata was enforced as a fatal runtime `throw` inside the critical request path.
- **Guard:** External provenance staleness is a non-blocking warning, never a runtime crash; `writing-library.mjs` is strictly optional.

### 2026-12-01 — Never embed `=>` inside Windows hook command strings
- **Symptom:** `.codex/hooks.json` inline `node -e "...e=>..."` created garbage files named `{process.stderr.write(e.message)` in the repo root on Windows `cmd /c`.
- **Cause:** Unquoted `>` is a shell redirection operator in Windows `cmd.exe`.
- **Guard:** All hooks call file paths (`node scripts/run-hook.mjs --runtime ...`); `validate-template.mjs` rejects `=>` and `bash ` in every `hooks.json` / `settings.json`.

### 2026-12-01 — Never attach synchronous hooks to `read_file` in global core
- **Symptom:** Across 24 chats there were 16,435 `read_file` calls and 22,772 planner turns; spawning `node.exe` on every read adds huge cumulative latency.
- **Cause:** Over-broad `PreToolUse` matchers copied from non-synchronous assumptions.
- **Guard:** `yokhan-core` gates only `run_command|write_file|edit_file`, `SessionStart`, `Stop`, and a fast `CHECKPOINT`-only `PreInvocation` check.

### 2026-12-01 — Validate tracked template surface, not git-ignored local overrides
- **Symptom:** `validate-template` failed on local `.claude/settings.local.json` and `tasks/.active-*`.
- **Cause:** Raw filesystem walk mixed local runtime state with shipped template files.
- **Guard:** Exclude local-only runtime paths from template release checks while preserving secret scanning on tracked files.

### 2026-12-01 — Do not assume `bash` exists in Windows PowerShell PATH
- **Symptom:** 56 command failures from missing `bash`/Unix utilities and 283 PowerShell quoting failures across 24 chats.
- **Cause:** Template helpers required Git Bash and inline multi-line `-e`/`-c` snippets.
- **Guard:** Every template command runs via pure Node.js (`node scripts/tpl.mjs <cmd>`); multi-line scripts go to scratch `.mjs`/`.ps1` files.

### 2026-12-01 — Separate builder execution from independent acceptance & visual QA
- **Symptom:** 90 visual/asset QA complaints and 32 "fake done / not wired" complaints even on Gemini 4 Neon (High).
- **Cause:** Authors self-certified builds and generated images without fresh-eyes critique or live app wiring checks.
- **Guard:** `yokhan-visual-qa` blocks shipping unaudited images; `independent-verifier` uses a fresh `flash` subagent and requires `Runtime Wiring Proof`.
