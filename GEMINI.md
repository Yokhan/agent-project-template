# Antigravity (Gemini) Guide
<!-- Template Version: 7.6.0 -->

Inherits `AGENTS.md`. Antigravity-specific tool routing:

- **Native UX tools:** use `update_steps` for 3+ step tasks, `update_focus` across phases, `ask_question` for design/tech forks, and `generative_ui` for visual comparisons/diagrams.
- **Browser (`Model: "flash"`):** delegate live web verification to `browser` **only for Tier 2/3 verification** (skip on Tier 1 minor UI tweaks while user views live web).
- **Subagents & batch:** launch 2–4 concurrent `invoke_subagent` calls in ONE turn for independent modules (`Model: "flash"` for read-only/tests/browser/visual-critic/bounded edits; `inherit` for complex coding); use `run_workflow` for 8+ batch items; use `swarm` (`workspace: "share"`) ONLY when user invokes `/swarm`.
- **Customizations & scratch:** active hooks live in global `yokhan-core` / `yokhan-visual-qa`; keep project overlays in `.agents/skills/project-*`, `.agents/visual-qa.json`, `.agents/honesty-gate.json`, and `docs/accepted-locks.json`. Put disposable scripts in `<artifactDir>/scratch/`, never the repo root.
