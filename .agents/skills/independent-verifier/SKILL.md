---
name: independent-verifier
description: Run one fresh read-only acceptance verification pass before closing Tier 3 major waves (L), releases/deploys, or critical runtime wiring (auth/payments/game HUD). Skip for Tier 1–2 routine features and fixes.
---

# Independent Verifier

Separates execution from acceptance on high-risk work without burning tokens on routine edits.

## When to Run vs Skip

- **RUN ONCE at the end (Tier 3):** major multi-module waves (`L`), releases/deployments, critical runtime wiring (game HUD, payments, OAuth, packaging), or high-stakes regression fixes.
- **SKIP (Tier 1–2):** minor edits, isolated single-module features, or tasks already verified by deterministic unit tests + user-visible preview. Never duplicate a `browser` walkthrough if fresh screenshots of the exact final state already exist.

## Protocol

1. **Dispatch one fresh read-only verifier** (`TypeName: "research"`, `Model: "flash"` / fast tier).
2. **Provide ONLY acceptance inputs** (never builder rationalizations): user requirement, `tasks/pinboard.md` constraints, `git diff --stat` + changed files, and objective pass/fail criteria.
3. **Require `Runtime Wiring Proof`** for UI, web, desktop, or game releases: verify the feature is wired and visible in the real built app at the project's target viewport(s) only (not only in code or Storybook, and do not open unrelated desktop/mobile viewports).
4. **Binary Verdict (`PASS` / `FAIL`):** every `PASS` item backed by observed command/screenshot evidence; `FAIL` lists concrete defects with file/line or screenshot proof. Unverified items must be reported honestly as gaps.
