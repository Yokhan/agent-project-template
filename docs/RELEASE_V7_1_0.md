# Release v7.1.0 — Cross-Project Asset, Design & Reference Sync Gate

## Summary
Eliminates silent drift between linked sibling repositories (shared design systems, images/icons, contracts, and downstream consumers) right at the end of every task:

1. **Project-owned link contract: `.agents/linked-projects.json`:**
   - Declares linked sibling repositories (`repo`), watched paths (`watch`), exact file/directory mirrors (`mirrors`), cross-repo reference checks (`references`), and downstream check scripts (`checkScript`).
   - Protected by `sync-template.mjs` so template updates never overwrite project link mappings.
2. **Automatic `Stop` hook enforcement (`scripts/lib/linked-projects-core.mjs` + `hook-core.mjs`):**
   - **0ms no-op** on standalone projects without `.agents/linked-projects.json`.
   - **Hard block (`continue`)** when declared `mirrors` drift (SHA-256 mismatch or missing target), declared `references` break, or a linked `checkScript` fails on changed watched files.
   - **One-shot advisory prompt** (fingerprinted per changed file set so it never infinite-loops) when watched assets/design files change in repos linked via `watch`-only sibling contracts.
3. **Unified CLI & drift integration:**
   - `node scripts/tpl.mjs links [--root <dir>] [--sync] [--dry-run] [--json] [--strict]` — checks all cross-project links and optionally synchronizes declared file/directory mirrors in one command.
   - `node scripts/tpl.mjs drift` — automatically runs cross-project mirror/reference checks and validates `package.json` `file:../...` sibling paths.
4. **Core Handoff rule in `AGENTS.md`:**
   - Explicitly instructs agents to verify `.agents/linked-projects.json` and sibling consumers before finishing whenever shared images, design-system tokens/components, or contracts change.
