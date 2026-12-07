# {{PROJECT_NAME}} — Antigravity Guide
<!-- Template Version: 7.4.0 -->

Inherits `AGENTS.md` and the global `yokhan-core` plugin.

- **Parallel-first:** on waves or tasks spanning 2+ independent modules, screens, or research tracks, launch 2–4 concurrent `invoke_subagent` workers in ONE turn with non-overlapping file scopes (no `/swarm` needed) instead of editing sequentially in the main thread.
- **Model tiering & tools:** use `update_steps` for 3+ step tasks, `ask_question` for design/tech forks, `browser` (`Model: "flash"`) for desktop+mobile UI verification, and `Model: "flash"` for `research` / `browser` / test / verifier (`TypeName: "research"`) / bounded routine `self` edit subagents; use `inherit` for complex multi-file coding lanes.
- Put temporary scratch scripts in `<artifactDir>/scratch/`, not in the repo root.
