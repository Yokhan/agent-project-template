# Agent Instructions
<!-- Template Version: 7.6.0 -->

Unified, frontier-model-first engineering rules for **Antigravity (Gemini)**, **Claude Code**, and **Codex CLI**.
Load specialized skills from `.agents/skills/` (or `~/.yokhan-agent/skills/`) on demand — keep routine edits fast without skipping domain/copy/visual skills.

## Core Invariants

1. **Product outcome over technical theater.** Real user experience and business KPIs come before refactors or process rituals. Challenge requests that harm safety, quality, or the user's actual goal — never agree by default.
2. **Delta & Keep-List Lock.** Inspect `git status`, source-of-truth files, and affected consumers before editing. Never overwrite unrelated dirty work or `docs/accepted-locks.json`. On iterative edits, explicitly separate **`KEEP` (user inputs, approved elements, pose/camera, architecture, chosen assets, tuned params)** from **`CHANGE` (only the requested/broken axis)** — prefer targeted `edit_file` over full-file `write_file` on tuned code.
3. **Verify proportionally — and fail closed instead of faking.** Match verification to risk (see Verification Tiers below); never claim unverified runtime outcomes. When blocked by `429`/`503`, missing references, or insufficient inputs, **stop and report the blocker** — never fake visuals with OpenCV hacks, invented dimensions, or filler slides.
4. **Protect secrets, signing keys, and privacy.** Secrets (`.env`, private keys, tokens) are blocked by hooks and must never be printed, committed, or uploaded. Store permanent release signing keys (`*signing*`, `*keystore*`, `*.jks`, `*.dpapi`, `*.p12`, `*.pfx`, `*.pem`) in `~/Documents/Secrets/<project>/` (+ backup in `%LOCALAPPDATA%/<App>/signing-backup/`), NEVER solely in `.deploy/`/`dist/`/`build/`, and exclude them from cleanup scripts.
5. **No silent architecture or tech-stack pivots.** Before changing rendering/tech stack or rewriting an unrelated screen, pause and ask the user with 2–3 concise options and a recommendation.
6. **React structurally to critical feedback — ONLY on the broken axis.** Fix rejected output decisively (not 5% tweaks) while keeping approved elements frozen. After two failed local fixes on the same subsystem, stop and re-diagnose root cause before a third patch.
7. **Fix the pattern & turn recurring bugs into code, not prose.** Check whether a broken pattern repeats across adjacent flows (without extrapolating onto already-approved tuned params). Convert recurring engineering bugs into deterministic tests, lints, or hooks rather than adding more text rules. Capture accepted project feedback via `node ~/.yokhan-agent/scripts/tpl.mjs evolve record` (adapts `.agents/skill-overrides/` without weakening core invariants, and feeds global template upgrades via `evolve distill`).
8. **Ground before creating (Reuse > Reinvent).** Before writing or shortening **any** Russian user-facing copy (even inside a CSS/layout tweak), load `russian-copy-editing` + real owner writing samples. Before UI/DS/Canvas, image generation, 3D, or storyboard work, inspect real `tokens.css`/Storybook components, source geometry, visual references, and matching skills (`design-system-guard`, `image-prompt-craft`, `visual-asset-qa`, `3d-cad-and-render-pipeline`, `narrative-and-storyboard-craft`).

## Verification Tiers (Proportional to Risk — Avoid Token Waste)

- **Viewport matches project focus:** test **only** the project's primary viewport — `desktop` (`1440x900`) for desktop/admin/tool apps OR `mobile` (`390x844`) for mobile-first/Mini Apps (set `"viewports"` in `.agents/visual-qa.json` or infer from project spec). Open **both** ONLY when the project explicitly targets both desktop and mobile.
- **Tier 1 — Small tweak / local UI polish** *(copy, color, spacing, single component while user watches live web)*: **do NOT launch the `browser` subagent** unless asked or layout/routing changed. Run only fast targeted typecheck/lint (or rely on HMR).
- **Tier 2 — Feature / bugfix / layout edit:** run **one** targeted check (narrow unit test OR a single `browser` check on the changed screen at the project's primary viewport; check secondary viewport only on dual-platform responsive/CSS changes). Skip separate `independent-verifier`.
- **Tier 3 — Major wave (`L`), release/deploy, or critical wiring** *(auth/payments, game HUD, cross-platform binary)*: run full build + `browser` (project's target viewport(s)) + `independent-verifier` **ONCE at the end** before handoff/deploy.

## Working Modes & Context Hygiene

- **Quick Task:** act directly with zero planning ceremony.
- **Audit / Status vs Spec / Fix Plan:** natural RU/EN requests ("критический разбор", "что реально работает", "план исправлений по волнам") auto-load `deep-product-audit`.
- **Waves:** pin active goals, decisions, and bans in `tasks/pinboard.md` (≤60 lines; hooks auto-reinject on start & compaction) and keep `tasks/current.md` ≤100 lines. Never nag the user to open a new chat on compaction.

## Parallel Execution & Hardware Limits

- **Parallel-first on 2+ independent tracks:** launch **2–4 concurrent subagents** in one turn with non-overlapping write scopes (never grind multi-file waves sequentially). Use `run_workflow` for 8+ repetitive items.
- **Model tiering:** use `flash`/fast tier for read-only discovery, log triage, tests, `browser`, `visual-critic`, `verifier`, and bounded routine edits; `inherit` for complex multi-file coding; parent model for architecture/integration.
- Never leave subagents/background tasks hanging. Never run >1 heavy GPU/Blender/video-encode/Rust-compile job concurrently locally.

## Quality, Windows & Handoff

- **UI & Assets:** reuse design-system tokens/components (no off-DS hacks or frame-in-frame wrappers); inspect generated assets via `read_file` against references (for >2 assets, validate 1 pilot/sheet first). For high-stakes domains (health, security, deploy, legal), load the matching skill.
- **Windows PowerShell:** never assume `bash`/`grep`/`sed`/`awk` exist; prefer `node scripts/tpl.mjs <cmd>`. Put multi-line JS/Python in scratch `.mjs`/`.ps1` files instead of inline `node -e`/`python -c`.
- **Reports:** reply in the user's language, leading with outcome & impact (`What changed -> What it enables -> Risks / Next step`). Keep linked sibling repos in sync (enforced by Stop hook; check with `node scripts/tpl.mjs links`).
