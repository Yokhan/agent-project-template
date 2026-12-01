---
name: wave-planning
description: Plan multi-step features, product waves, or roadmaps with clear user outcomes, explicit exclusions, acceptance evidence, and pinboard updates. Skip for small direct edits.
---

# Wave Planning

Use for substantial features, staged product waves, or when scope/constraints change.

## Contract

1. **Product wave = usable version of the product**, not an internal refactor bundle. Name the end user, what they can do after this wave, and which product KPI or friction point improves.
2. **State boundaries explicitly:**
   - **In scope:** smallest valuable reversible increment.
   - **Out of scope:** honest exclusions (not hidden debt).
   - **Acceptance evidence:** concrete observable proof (live browser flow, real app build, deployed check) — never just "unit tests pass" or "code compiles".
3. **Avoid speculative scaffolding:** do not prebuild unused abstractions for future waves unless required by an accepted interface.
4. **Update `tasks/pinboard.md` (≤60 lines):** record the wave goal, key accepted decisions, locked artifacts, and explicit user bans ("DO NOT" list) so context survives compaction.
5. **Partial delivery:** if part of a wave is independently accepted and another part is blocked, ship or accept the clean unit honestly and record carryover with its exact blocker and next wave.
6. **Replan trigger:** if an assumption breaks (performance limit, API/platform blocker, user pivot), stop and present 2–3 concise options with tradeoffs before continuing.
