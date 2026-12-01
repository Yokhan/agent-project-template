# Active Pinboard — agent-project-template v7.0.0

## Active Goal
- Deliver lean, frontier-model-first `v7.0.0` tuned for Antigravity (Gemini 4 Neon) and symmetrically simplified for Claude Code and Codex CLI.

## Accepted Decisions (Do Not Revert)
- One unified cross-platform Node.js hook engine (`scripts/run-hook.mjs`) for Antigravity, Claude Code, and Codex CLI — zero Bash/Python dependencies on Windows.
- Package shared core as two installable Antigravity plugins: `yokhan-core` (always-on lean rules, safety, Golden Lock, compaction rehydration) and `yokhan-visual-qa` (opt-in visual/asset QA & Style-DNA gates).
- Symmetrically remove model-babysitting bloat (Sol/Luna/Astra quotas, `codex-turn.js`, 47 `codex-*` + 33 `.claude/skills/` duplicates, mandatory `writing-library` calendar crash, mandatory `managed-temp` wrapper).
- Never hook `read_file` in `yokhan-core`; keep `PreInvocation` silent except right after `CHECKPOINT` compaction.

## Explicit User Bans ("DO NOT")
- Do NOT reintroduce multi-runtime skill duplication or Bash-only Windows helpers.
- Do NOT put project-specific product code inside the agent template core.
- Do NOT force-push or delete historical `v6.4.3` tag or `archive/pre-v7-20261201` backup branch.

## Next Step
- Complete plugin packaging, fleet/retro telemetry tools, full v7 test suite, and independent verification.
