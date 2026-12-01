---
name: root-cause-debug
description: Systematically diagnose bugs, regressions, and repeated failures. Enforces reproduce-isolate-fix discipline and triggers a Change Strategy Gate after two failed local repairs.
---

# Root-Cause Debug & Change Strategy Gate

## Standard Debug Loop

1. **Reproduce first:** capture the exact failing input, log, or visual symptom before editing.
2. **Trace the affected boundary:** read the failing code AND its direct callers/consumers (`git status` + recent commits) to see if this is a local typo or an architectural/ownership mismatch.
3. **Minimal targeted fix + regression guard:** patch the root cause, not the symptom; add a focused regression test or deterministic check.
4. **Verify end-to-end:** confirm the original symptom disappears in the real runtime without breaking adjacent flows.

## Mandatory Circuit Breaker (2 Failed Attempts)

If **two local repair attempts** fail on the same subsystem — OR if initial reading already reveals architecture drift, duplicate state, wrong source-of-truth, or fragile compatibility shims:

1. **STOP local retries immediately.** Increasing reasoning effort or tweaking constants again is not a fix.
2. **Compare destinations objectively:**
   - **Bounded repair:** contract is sound, only implementation is broken.
   - **Targeted replacement:** boundary/ownership is broken; swap module cleanly while protecting verified external contracts.
   - **Retirement/simplification:** remove dead path or unnecessary layer.
3. **Ask the user** (via `ask_question` with 2–3 options + recommendation) **only** if the chosen change alters product behavior, tech stack, public contracts, data, cost, or irreversible state. Otherwise apply the reversible internal fix and explain clearly why the approach changed.
