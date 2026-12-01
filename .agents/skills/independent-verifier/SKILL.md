---
name: independent-verifier
description: Run an independent acceptance verification pass using a fresh read-only verifier subagent before closing M+ features, UI/game wiring, or releases. Separates execution from acceptance.
---

# Independent Verifier

Never self-certify non-trivial work from the same context that wrote it.

## When to Run

- M+ feature implementations, refactors touching shared state, UI/game wiring, bugfixes after regressions, and any release/deployment.
- Skip for trivial typos or isolated one-line fixes.

## Protocol

1. **Dispatch a fresh verifier subagent** (`TypeName: "research"` or read-only worker, `Model: "flash"` in Antigravity / fast tier in Claude/Codex).
2. **Give ONLY the acceptance inputs** (never the builder's rationalization):
   - Original user requirement + `tasks/pinboard.md` constraints.
   - Exact diff / changed files (`git diff --stat` and key files).
   - Concrete acceptance checklist.
3. **Require `Runtime Wiring Proof`** for UI, web, desktop, or game work:
   - Verify the feature is actually wired, packaged, and visible in the real running app (not only isolated in code or Storybook).
   - Verify desktop (`1440x900`) and mobile (`390x844`) for web UI.
   - Verify no Golden Lock files (`docs/accepted-locks.json`) were altered unexpectedly.
4. **Binary Verdict:**
   - `PASS`: every criterion backed by observed command/browser/screenshot evidence.
   - `FAIL`: numbered list of concrete defects with file/line or screenshot proof → builder fixes and verifier re-checks the delta.
   - Unverified items must be reported honestly as gaps, never hidden as `PASS`.
