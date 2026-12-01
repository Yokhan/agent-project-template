# Hooks and Gates (v7.0.0)

All hooks run synchronously through `scripts/run-hook.mjs` (zero external npm packages, typical startup <60ms on Windows).

## Core Hooks (`yokhan-core` / `--mode core`)

| Event | Matcher | Behavior | Latency Design |
| :--- | :--- | :--- | :--- |
| `SessionStart` | — | Injects `tasks/pinboard.md` + compact `git status --short`. | Runs once per session. |
| `PreInvocation` | — | Checks `transcriptPath` size & `CHECKPOINT` count; re-injects `tasks/pinboard.md` ONLY after a new compaction (+ fresh-chat advice at ≥5 compactions). | Silent fast-exit on 99%+ of turns. |
| `PreToolUse` | `run_command\|write_file\|edit_file` (Antigravity)<br>`Bash\|Write\|Edit` (Claude/Codex) | Denies destructive shell commands & `.env`/key edits. Returns `ask` if writing a file locked in `docs/accepted-locks.json`. | Does **not** intercept `read_file` to avoid spawning processes on every read. |
| `Stop` | — | On normal completion (`NO_TOOL_CALL`, `!continuationActive`), validates UTF-8/no-BOM/no-mojibake/LF on modified tracked files (`git diff --name-only`). | Runs once per turn; skips untouched repos. |

## Visual QA Hooks (`yokhan-visual-qa` / `--mode visual`)

- **Style-DNA Guard (`PreToolUse` on `invoke_subagent|generate_image`):** activates only when `.agents/art-style-contract.json` exists in the project. Validates JSON style block (if required), existing reference anchor paths, and banned positive phrases/trademarks.
- **Critical Asset QA Gate (`PreToolUse`, `PostToolUse`, `PreInvocation`, `Stop`):** activates only after `image-generator` or `generate_image` is dispatched in the current session (instant <5ms no-op otherwise). Blocks copying/wiring newly generated images into project assets or finishing the turn until inspected via `read_file` and recorded via `scripts/asset-qa-verdict.mjs`.
- **Optional DS Stop Check:** if `.agents/visual-qa.json` defines `dsCheckScript` and UI files changed in `git diff`, runs that script on `Stop` (5s timeout).
