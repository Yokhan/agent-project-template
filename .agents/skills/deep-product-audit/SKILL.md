---
name: deep-product-audit
description: Auto-activate whenever the user asks (in Russian or English) for a critical project audit, honest status vs spec ("критический разбор", "что реально работает", "на какой мы волне", "аудит проекта"), or a systemic remediation plan ("план исправлений по волнам"). Runs a holistic two-pass product+UX+UI+engineering audit in one request and writes two separate repo deliverables (docs/audit-report.md and docs/fix-plan.md) before editing app code.
---

# Deep Product Audit & Systemic Fix Plan (One-Shot Two-Pass)

Use when the user asks for a critical audit against spec, wants to know what genuinely works in production vs what is broken, or asks for a systemic remediation plan (up to 30–100 high-level qualitative changes grouped into waves).

## Core Principle: One Holistic Mind, Zero Artificial Silos

Product, UX, UI, architecture, runtime, security, and tests are **one connected system**. Never split this audit into blind siloed roles ("tech without UI" or "product without code"). Trace every cause-and-effect chain end-to-end (`backend/data <-> contract <-> UI/UX <-> live user outcome`).

---

## Phase 1 — Whole-System Grounding & Live Probe (Pass 1)

1. **Read the source of truth (parallelize discovery when large):** inspect `PROJECT_SPEC.md` (or equivalent spec), `tasks/pinboard.md`, `tasks/current.md`, `docs/accepted-locks.json` (Golden Locks — `DO NOT MODIFY`), and the core app/UI/test files. On medium/large repos, fan out Phase 1 fact-gathering in parallel in one turn (e.g., `research` subagents for codebase/test scan + `browser` subagent at the project's target viewport(s)), while keeping holistic synthesis in the parent mind.
2. **Verify real runtime — never stop at static file reading:**
   - Run existing tests and check whether they test real user outcomes or are shallow stubs.
   - Boot the live app/server/build when runnable and exercise real flows + obvious edge cases (API contracts, error handling, auth/tokens, state transitions).
   - For web/UI apps, inspect the project's target viewport(s) (`desktop 1440x900`, `mobile 390x844`, or both only for dual-platform responsive web) via browser walkthrough when a live URL is available; never trust CSS/HTML in isolation.
3. **Establish an honest baseline:** state clearly which wave/stage the project is *actually* in, what genuinely works end-to-end at production quality, what is broken/unwired/mocked, and what is Golden-Locked.

---

## Phase 2 — Pattern-Driven Holistic Deepening (Pass 2, Built Directly on Pass 1)

Do **not** stop at Pass 1's list of isolated defects. Immediately run a deliberate second pass in the same holistic context, **using every Pass-1 finding as a lead** to uncover cross-cutting patterns across the entire system:

1. **Hunt recurring broken patterns:** if one module has an unwired component, raw off-DS color, unvalidated input, missing error state, or shallow test, search the rest of the codebase for every other place repeating the same pattern.
2. **Pull cross-layer chains:** trace each Pass-1 finding across `data/API <-> state/concurrency <-> UI/UX states (Empty, Loading, Error, Mobile) <-> user journey return/repeat use`. Look for:
   - hidden runtime crashes (null/wrong types, malformed payloads, oversized bodies, race conditions),
   - security/privacy seams (XSS, IDOR/missing token checks, exposed internals),
   - dead-end journeys (asking the user for data twice, broken redirects, silent failures),
   - indirect coupling to Golden-Locked files or shared DS tokens (`header.css -> tokens.css`).
3. **Collapse symptoms into root levers:** group scattered defects into the **5–10 systemic root causes** whose fix qualitatively transforms the product instead of patching symptoms one by one.

---

## Phase 3 — Two Separate Deliverables + Human Gate (Do Not Edit App Code Yet)

Write two clean, separate markdown documents in the project repo (UTF-8, LF) without touching application source code:

1. **`docs/audit-report.md` (Honest Audit & Cross-Cutting Patterns):**
   - **Real Status vs Spec:** actual wave/stage, what genuinely works end-to-end today, what is broken or fake-done, Golden Locks (`DO NOT MODIFY`).
   - **Pass 1 Findings:** concrete defects grounded in code + live runtime/UI evidence.
   - **Pass 2 Cross-Cutting Patterns & Second-Order Insights:** systemic patterns, recurring anti-patterns, cross-layer chain breaks, and hidden risks uncovered by deepening Pass 1.
2. **`docs/fix-plan.md` (Systemic Remediation Plan by Waves):**
   - **Target Product Bar & Root Systemic Levers** (the qualitative shifts, not 5% tweaks).
   - **Independent Release Waves (`Wave 1`, `Wave 2`, ...):** up to 30–100 high-level qualitative improvements with concrete lower-level specifics (exact files, contracts, edge cases, UI/mobile states, real tests).
   - **Acceptance Evidence per Wave:** real runtime, browser (project's target viewport(s)), and independent read-only verifier criteria — never build/unit tests alone.
   - **Explicit Cut / Non-Goals:** what we deliberately will NOT build, refactor, or touch (including Golden Locks).
3. **Update `tasks/pinboard.md`** (<=60 lines) with the active wave goal, locked artifacts, and key constraints.
4. **Stop before editing app code:** present a concise executive summary in chat with links to `docs/audit-report.md` and `docs/fix-plan.md` (and use `ask_question` only if genuine product/architecture forks need a decision). Wait for the user's go-ahead (*"делай по волнам"*) before implementing.
