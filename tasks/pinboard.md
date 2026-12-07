# Active Pinboard — agent-project-template v7.4.0

## Active Goal
- Maintain Zero-Copy Global Hub (`~/.yokhan-agent` + `yokhan-core` / `yokhan-visual-qa`) with Hook SLA (`>=80%` signal-to-noise, `0` subagent Stop spam, `1` Node.js spawn per event, `0` compaction nags, preventive mojibake guard).

## Accepted Decisions (Do Not Revert)
- Zero-Copy Global Hub (`node scripts/tpl.mjs install-global`, verified by `doctor` and `install-global --check`): single Node.js hook process (`yokhan-core --mode both`, `yokhan-visual-qa/hooks.json = {}`).
- Never nag the user to open a fresh chat on compaction (`CHAT HYGIENE NOTE` removed); delta-read `transcript.jsonl` tail for checkpoints.
- Subagent isolation (`detectSubagentSession`): skip `SessionStart` pinboard dumps, `HONESTY SELF-AUDIT GATE`, and advisory `CROSS-PROJECT SYNC` in subagents.
- `HONESTY SELF-AUDIT GATE` counts strictly `state.touched` (`>=5` non-doc files per wave in main chats only).
- `watchOnly` links never block `Stop` by default (opt-in `strictAdvisory: true`); deterministic `mirrors`/`references`/`checkScript` stay hard gates.
- Preventive `PreToolUse` + `Stop` mojibake check covers UTF-8, CP1251, and PowerShell 5.1 CP866 across all code/doc extensions.
- Keep copywriting/narrative/domain/3D skills intact; mechanical byte budgets enforced in `validate-template.mjs` and `check-drift.mjs`.

## Explicit User Bans ("DO NOT")
- Do NOT spam the user about context compaction / opening a fresh chat.
- Do NOT overwrite user's personal rules in `~/.codex/AGENTS.md` or Orca hooks in `~/.codex/hooks.json`.
- Do NOT force-push or delete `v6.4.3` tag or `archive/pre-v7-20261201` branch.

## Next Step
- Monitor v7.4.0 via `node scripts/tpl.mjs doctor` and `node scripts/tpl.mjs retro --days 7`.
