# Active Pinboard — agent-project-template v7.3.0

## Active Goal
- Maintain the lean Zero-Copy Global Hub (`~/.yokhan-agent` + `yokhan-core` / `yokhan-visual-qa`) for Antigravity (Gemini 4 Neon), Claude Code, and Codex CLI with high signal, zero hook spam, and strict Delta/Keep-List fidelity.

## Accepted Decisions (Do Not Revert)
- Zero-Copy Global Hub (`node scripts/tpl.mjs install-global`): canonical scripts/skills live in `~/.yokhan-agent/`, Antigravity plugins in `~/.gemini/config/plugins/`, non-destructive merges in `~/.claude/` and `~/.codex/` (preserving personal rules & Orca hooks). Projects keep only project-specific files.
- Workspace `.agents/hooks.json` stays `{}` by default when global `yokhan-core` is active (prevents double-firing hooks).
- Anti-drift Core Invariants: Delta & Keep-List Lock (never throw away approved parts or rewrite tuned files wholesale), Fail Closed (never fake visuals/data on 429/503), Ground Before Creating (real owner samples, references, exact code geometry).
- `visual-qa-core.mjs` ignores comparison boards/previews/proofs and automatically yields when a project runs its own `enforce-asset-critical-qa` hook.
- `hook-core.mjs` tracks strictly session-owned mutations (`didMutate`) so read-only subagents are never blocked by concurrent parent/sibling edits; advisory `watch`-only `CROSS-PROJECT SYNC` fires at most once per link per session.

## Explicit User Bans ("DO NOT")
- Do NOT reintroduce multi-runtime skill copies inside project repos or Bash-only Windows helpers.
- Do NOT force-push or delete historical `v6.4.3` tag or `archive/pre-v7-20261201` backup branch.
- Do NOT overwrite user's personal rules in `~/.codex/AGENTS.md` or Orca hooks in `~/.codex/hooks.json`.

## Next Step
- Monitor v7.3.0 across active projects after `install-global` rollout.
