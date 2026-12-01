---
name: parallel-orchestration
description: Choose the right delegation pattern, subagent model tier, batch workflow, and anti-hang hygiene for multi-part or parallel engineering tasks.
---

# Parallel Orchestration & Subagent Hygiene

Delegate when it genuinely speeds up execution or gives independent verification — never spawn filler agents.

## Choosing the Right Mechanism

| Task Shape | Pattern | Model Tier |
| :--- | :--- | :--- |
| Codebase search, log triage, doc lookup | `invoke_subagent` (`research`) | `flash` / fast |
| Independent acceptance or visual review | `invoke_subagent` (`research` / `self`) | `flash` / fast |
| Live web/UI walkthrough | `invoke_subagent` (`browser`) | `flash` |
| Repetitive batch (10+ files, screens, assets) | `run_workflow` fan-out + aggregate | `flash` |
| 2–3 independent write lanes (explicit `/swarm`) | `swarm` with `workspace: "share"` | parent / explicit |
| Complex architecture or coupled integration | Keep in parent thread | parent (`pro` / `inherit`) |

## Hard Guardrails

1. **Non-overlapping write scopes:** never assign two concurrent workers to edit the same files.
2. **Give complete bounded contracts:** every worker gets exact target files, constraints from `tasks/pinboard.md`, acceptance criteria, and expected output format — not a vague summary.
3. **No hanging workers (Watchdog rule):** check active subagents and background tasks before finishing a turn. Never leave orphaned workers blocking user interaction; report progress or cancel stuck tasks explicitly.
4. **Hardware admission limit:** never run more than 1 heavy GPU/Blender/video-encode/Rust-compile worker simultaneously on the local machine.
5. **Read-only means read-only:** review/research workers must never run `git checkout`, `git reset`, or edit shared worktree files.
