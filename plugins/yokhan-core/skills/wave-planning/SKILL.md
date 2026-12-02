---
name: wave-planning
description: Plan product finals, systemic high-level improvement audits (30-50 items), end-to-end UX waves, decision matrices, and independent release units. Skip for small direct edits.
---

# Wave & Product Planning

Use for product roadmaps, "final product & gap" reviews, high-level systemic improvement lists, staged waves, or whenever scope/constraints change.

## 1. Anchor on Product Final & Honest Gap
- Start from the **agreed final product bar / reference standard** and the end user's outcome — never from an internal refactor list.
- Give an **honest current-state gap check** (what genuinely works end-to-end, what is broken or at "2/10", and what systemic root causes block the final bar). Never invent fake readiness percentages from file/test counts.

## 2. Systemic Audit-to-Waves Mode ("Up to 30-100 High-Level Improvements")
When asked for a broad critical audit or systemic upgrade plan:
- For a full one-shot two-pass audit + separate plan (`docs/audit-report.md` + `docs/fix-plan.md`), load **`deep-product-audit`** — run Pass 1 (whole-system grounding + live probe) and Pass 2 (cross-cutting pattern hunting built on Pass 1) in one holistic mind before drafting waves.
- Group proposals by **root architectural, UX, visual, or business levers** — reject 5% cosmetic tweaks, hardcoded patches, and over-engineered ceremony.
- Explicitly separate **High-Leverage / Do Next (Wave 1)**, **Later Waves**, and **Cut / Redundant** so the user sees what NOT to waste effort on.
- When executing approved waves autonomously to completion, close the final wave with real runtime/browser evidence (`1440x900` + `390x844` for web UI) and an **`independent-verifier`** pass on fresh context.

## 3. End-to-End Journey Waves & Independent Releases
- **One wave = one usable, verifiable upgrade of the product** derived from a complete user journey (`entry -> primary action -> external redirect/payment/auth/lobby return -> repeat use`), including `Loading`, `Error`, `Empty`, and `Mobile (390x844)` states — never isolated disconnected screens.
- **State boundaries explicitly:** In scope (smallest valuable reversible increment), Out of scope (honest exclusions, not hidden debt), and **Acceptance Evidence** (real app/browser/device walkthrough, never just build/unit tests).
- **Independent release units & partial delivery:** do not stall an accepted independent unit waiting for an unrelated blocked item; ship or accept the clean unit and record carryover with its exact blocker and next wave.
- **No speculative scaffolding:** avoid prebuilding unused future abstractions unless required by an accepted contract.

## 4. Structured Decisions & Before/After Alignment
- When 2+ product, UX, or tech-stack forks require user input, present a **crisp decision matrix** (options, tradeoffs, clear recommendation) via `ask_question` or an interactive `generative_ui` selector/fitting-room — never bury multiple decisions in one wall of prose.
- For major UI/visual redesigns, propose **1 pilot / before-after preview** before scaling across all screens.

## 5. Continuity & Replan Discipline
- Update `tasks/pinboard.md` (<=60 lines) with the active wave goal, accepted decisions, locked artifacts (`docs/accepted-locks.json`), and explicit user bans ("DO NOT" list) so context survives compaction.
- **Replan trigger:** if a core assumption breaks (performance SLA, platform/API limit, user rejection), pause and surface 2–3 concrete options with tradeoffs before continuing.
