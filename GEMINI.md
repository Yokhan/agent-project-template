# Antigravity (Gemini) Guide
<!-- Template Version: 7.1.3 -->

Inherits all invariants from `AGENTS.md`. Use Antigravity's native capabilities instead of legacy CLI wrappers:

- **Live progress:** Use `update_steps` for multi-step work (3+ steps) and `update_focus` across phases.
- **Structured choices:** Use `ask_question` for design forks, tech pivots, and decision matrices instead of walls of text.
- **Rich review & prototypes:** Use `generative_ui` when interactive selectors, comparison tables, or visual diagrams clarify a decision.
- **Browser & visual checks:** Delegate live web/UI verification directly to the `browser` subagent (`Model: "flash"`) across desktop and mobile viewports.
- **Parallel-first execution & subagents:**
  - On waves or tasks spanning **2+ independent modules, screens, or research/audit tracks**, launch **2–4 concurrent `invoke_subagent` workers in ONE turn** with non-overlapping write scopes (no `/swarm` needed) — avoid editing dozens of files sequentially in the main thread.
  - Pass `Model: "flash"` for `research`, `browser`, log collection, tests, `visual-critic`, independent `verifier`, and bounded routine edits; pass `inherit` for complex multi-file coding lanes.
  - Use `run_workflow` for repetitive batch fan-out (8+ independent screens, assets, or modules).
  - Use `swarm` (only when explicitly invoked with `/swarm`) with `workspace: "share"` for shared-board parallel lanes.
- **Hooks & plugins:** Active lifecycle hooks live in global plugin `yokhan-core` (and optional `yokhan-visual-qa`) plus workspace `.agents/hooks.json`. Keep project customizations in `.agents/skills/project-*`, `.agents/visual-qa.json`, and `docs/accepted-locks.json`.
- **Scratch scripts:** Place disposable PowerShell/Node helper scripts in `<artifactDir>/scratch/`, never inside the workspace root.
