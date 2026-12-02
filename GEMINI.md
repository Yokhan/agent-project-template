# Antigravity (Gemini) Guide
<!-- Template Version: 7.1.0 -->

Inherits all invariants from `AGENTS.md`. Use Antigravity's native capabilities instead of legacy CLI wrappers:

- **Live progress:** Use `update_steps` for multi-step work (3+ steps) and `update_focus` across phases.
- **Structured choices:** Use `ask_question` for design forks, tech pivots, and decision matrices instead of walls of text.
- **Rich review & prototypes:** Use `generative_ui` when interactive selectors, comparison tables, or visual diagrams clarify a decision.
- **Browser & visual checks:** Delegate live web/UI verification directly to the `browser` subagent (`Model: "flash"`) across desktop and mobile viewports.
- **Subagents & parallelism:**
  - Use `invoke_subagent` with `Model: "flash"` for `research`, log collection, `visual-critic`, and independent `verifier` passes; use `inherit` only for complex coding/synthesis.
  - Use `run_workflow` for repetitive batch fan-out (e.g., auditing 10+ screens/assets/modules).
  - Use `swarm` (only when explicitly invoked with `/swarm`) with `workspace: "share"` for parallel write lanes.
- **Hooks & plugins:** Active lifecycle hooks live in global plugin `yokhan-core` (and optional `yokhan-visual-qa`) plus workspace `.agents/hooks.json`. Keep project customizations in `.agents/skills/project-*`, `.agents/visual-qa.json`, and `docs/accepted-locks.json`.
- **Scratch scripts:** Place disposable PowerShell/Node helper scripts in `<artifactDir>/scratch/`, never inside the workspace root.
