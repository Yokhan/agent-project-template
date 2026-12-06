---
name: root-cause-debug
description: Systematically diagnose bugs, regressions, and repeated failures. Enforces reproduce-isolate-fix discipline, deterministic regression guards, and a Change Strategy Gate after two failed local repairs.
---

# Root-Cause Debug & Change Strategy Gate

## Standard Debug Loop

1. **Reproduce first:** capture the exact failing input, log, or visual symptom before editing.
2. **Trace the affected boundary:** read the failing code and its direct callers (`git status` + recent commits) to distinguish a local typo from an ownership/contract mismatch.
3. **Minimal fix + executable regression guard:** patch the root cause and convert recurring engineering bugs into a **targeted regression test, linter rule, or hook check** — not another line of prose in `AGENTS.md`.
4. **Targeted verify:** run the focused failing test/repro first; reserve full test suites and builds for Tier 3 waves or pre-commit.

## Mandatory Circuit Breaker (2 Failed Attempts)

After **two failed local fixes** on the same subsystem (or when architecture drift / duplicate state / wrong source-of-truth is evident):

1. **STOP local retries.** Tweaking constants again is not a fix.
2. **Pick the structural move:** bounded repair (sound contract), targeted module replacement (broken boundary), or simplification/deletion (dead layer).
3. **Ask the user** (`ask_question`, 2–3 options + recommendation) only if the move changes product behavior, tech stack, public contracts, data, cost, or irreversible state.
