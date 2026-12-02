# Release v7.0.2 — Holistic Two-Pass Audit, Pattern-Hunting Invariant & Full Negative Tests

## Summary
Sharpens `v7` around real multi-pass product engineering without siloed review ceremony:

1. **New skill: `.agents/skills/deep-product-audit/SKILL.md` (bundled in `yokhan-core`):**
   - Runs a **holistic one-shot two-pass audit** (Product + UX + UI + Engineering + Live Runtime in ONE unified mind — zero artificial silos) and produces **two separate repo deliverables** before touching app code:
     - `docs/audit-report.md` — honest current state vs spec, Pass-1 grounded code+runtime findings, and Pass-2 cross-cutting patterns/chains built directly on Pass-1 leads.
     - `docs/fix-plan.md` — systemic high-level qualitative changes (up to 30–100 items) with concrete lower-level specifics, independent release waves, real acceptance evidence, and explicit `Cut / Non-Goals`.
   - Updates `tasks/pinboard.md` and stops at a clean human gate before code edits.
2. **New Core Invariant #7 in `AGENTS.md`:**
   - *"Fix the pattern, not just one symptom."* Whenever a non-trivial task uncovers a broken pattern (unwired UI, missing validation, DS violation, shallow test, fragile UI↔API seam), check adjacent flows and fix/propose systemically rather than patching one spot silently.
3. **Hook resilience on Windows bursts:**
   - Strip UTF-8 BOM from stdin in `scripts/run-hook.mjs` and increase hook timeout from `10s` to `20s` to prevent spurious `context deadline exceeded` during parallel tool bursts under Windows Defender.
4. **Expanded automated negative & CLI smoke test coverage (`scripts/test-template.mjs`):**
   - Added negative tests for: `Stop` UTF-8 BOM / mixed CRLF blocking, `Stop` `dsCheckScript` non-zero exit blocking, `asset-qa-verdict.mjs` refusing `PASS` without `read_file` + `FAIL`/`ESCALATE_USER` keeping gates closed, `sync-template.mjs` conflict detection & target mismatch guards, and CLI smoke tests (`tpl.mjs`, `writing-library.mjs`, `fleet-audit.mjs`, `agy-retro.mjs`).
