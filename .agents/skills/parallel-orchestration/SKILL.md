---
name: parallel-orchestration
description: Choose the right delegation pattern, subagent model tier, batch workflow, and anti-hang hygiene for multi-part or parallel engineering tasks.
---

# Parallel Orchestration & Subagent Hygiene

Default to parallel fan-out whenever work splits into **2+ independent tracks or non-overlapping write scopes** — never grind through large multi-file waves sequentially in the main thread, and never spawn filler agents for tiny 1–2 file edits.

## Choosing the Right Mechanism

| Task Shape | Pattern | Model Tier |
| :--- | :--- | :--- |
| **2–4 independent coding/edit lanes (normal chat, no `/swarm` needed)** | Parallel `invoke_subagent` (`self`) in ONE turn, non-overlapping files | `flash` (bounded) / `inherit` (complex) |
| **Multi-track discovery / audit (code + browser + tests)** | Parallel `invoke_subagent` (`research` + `browser`) in ONE turn | `flash` / fast |
| Codebase search, log triage, doc lookup | `invoke_subagent` (`research`) | `flash` / fast |
| Independent acceptance or visual review | `invoke_subagent` (`research` / `self`) | `flash` / fast |
| Live web/UI walkthrough | `invoke_subagent` (`browser`) | `flash` |
| Repetitive batch (8+ files, screens, assets) | `run_workflow` fan-out + aggregate | `flash` |
| Shared-board parallel lanes (explicit `/swarm` only) | `swarm` with `workspace: "share"` | parent / explicit |
| Coupled architecture decisions or final cross-lane integration | Keep in parent thread | parent (`pro` / `inherit`) |

## Hard Guardrails

1. **Non-overlapping write scopes:** never assign two concurrent workers to edit the same files.
2. **Give complete bounded contracts:** every worker gets exact target files, constraints from `tasks/pinboard.md`, acceptance criteria, and expected output format — not a vague summary.
3. **No hanging workers (Watchdog rule):** check active subagents and background tasks before finishing a turn. Never leave orphaned workers blocking user interaction; report progress or cancel stuck tasks explicitly.
4. **Hardware admission limit:** never run more than 1 heavy GPU/Blender/video-encode/Rust-compile worker simultaneously on the local machine.
5. **Read-only means read-only:** review/research workers must never run `git checkout`, `git reset`, or edit shared worktree files.
