---
name: design-system-guard
description: Enforce design-system tokens, circle/aspect geometry, sibling-molecule ripple review, Storybook/Flow-Map Canvas UX, component reuse, and DS-to-consumer delivery parity.
---

# Design System, Interactive Canvas & Consumer Delivery Pipeline

Use whenever creating, evolving, or wiring a design system, Storybook/Portal workbench, interactive Flow-Map Canvas, or consumer UI screens.

## 1. Source-of-Truth First (Never Style From Memory)

- Before writing or updating ANY screen/component, read the project's actual `tokens.css` (or `gv-tokens.css`), Storybook/catalog components, and screen-transition / flow-map table. **Never** invent outdated layouts from memory or copy legacy screens.
- When introducing or updating a semantic token (e.g., a new section accent color), **grep and update ALL consumers** inside the DS and linked apps — never leave half the screens on old tokens or raw hex values.
- Run `node ~/.yokhan-agent/scripts/tpl.mjs ds-check` (or the repo's `check-token-parity` / `check-rendered-tokens`) after token or component edits.

## 2. Geometric, Token & Visual Hierarchy Invariants

1. **Circle & Aspect-Ratio Lock (Zero Ovals / Squashed Badges!):** every circular badge, number dot, avatar, icon button, or indicator MUST enforce `aspect-ratio: 1 / 1; flex-shrink: 0; border-radius: 9999px;` (or equal fixed `width`/`height` + `flex-shrink: 0`). Verify `|width - height| <= 1px` — never let flex shrink turn circles into ovals or rounded rectangles.
2. **Tokens, Peer Uniformity & DS Vocabulary:** never hardcode off-DS colors, radii, borders, or spacing; never invent alien patterns absent from the DS (e.g., left-accent callout bars or raw browser bullets when the DS doesn't use them). Same-class interactive controls (e.g., quick presets vs items) MUST share one radius/height/pill token. Never stuff long explanatory prose inside buttons.
3. **Clear Selection & Color Restraint:** every selectable control (tabs, budget pills, mode chips) must have an unmistakable `selected` token state; limit primary accent color to **max 1 focal point per zone** so attention hierarchy stays crisp.
4. **Subtract & Value-First Above the Fold:** show the promised preview/result immediately instead of walls of text; remove nested borders ("frame inside frame") and decorative clutter. External catalog headers stay outside component frames (Figma-style).
5. **Full States & Target Viewports:** cover Default, Hover, Active, Focus, Selected, Disabled, Loading, Error, and Empty states at the project's target viewport(s) (`1440x900`, `390x844` / safe areas, or both only for dual-platform responsive web) with zero horizontal scroll or clipped text.

## 3. Interactive Canvas / Storybook Workbench / Flow-Map Standards

Whenever building or maintaining a visual review canvas, Storybook workbench, or design-system portal:
1. **Zoom & Pan Persistence (Never Reset on State Toggle!):** switching a component's state, variant, or theme MUST preserve `{zoom, panX, panY}` — never snap zoom back to `100%`. Support deep inspection zoom (**up to `>= 400%`**) and an accessible **debug/overlay toggle**.
2. **Fast Index / Grid Companion:** on multi-screen flow canvases, always provide a quick sidebar/search index or compact comparison grid so users never lose screens or variants across a huge canvas.
3. **Anti-Reload-Loop & Server Stability:** exclude all generated previews, review JSONs, caches, and screenshots in `server.watch.ignored` (Vite/Storybook) and debounce file watchers so preview generation never triggers endless HMR reload loops. On Windows, bind explicitly to `127.0.0.1` / `0.0.0.0` and verify `200 OK` after restarts or sleep wakeups.

## 4. DS → Consumer Delivery Parity (Storybook ≠ Production App!)

- Updating Storybook or the DS repo does **NOT** automatically update consumer apps. Record the delivery contract (immutable package version or static-adapter SHA-256 manifest + local adapter boundary — never silently mutate copied DS CSS inside consumer services).
- Verify in the live consumer app (`Runtime Wiring Proof`): real computed CSS tokens match the DS, icons load (`naturalWidth > 0`) without leaking between unrelated modules, and screen navigation matches the DS transition table. Follow `AGENTS.md` Verification Tiers (do not open the browser on minor Tier 1 copy/spacing tweaks).

## 5. Sibling-Molecule Ripple Review (Propagate Accepted Decisions!)

Whenever an improvement, cleanup, or strict rule on ANY DS atom, molecule, or CSS primitive is accepted by the user (e.g., removing "optional backdoor" props like `badge`/`appearance="contrast"` from `SegmentedControl`, tightening surface/radius/focus rules, or unifying states):
1. **NEVER jump straight to screens** with "this DS block is clean, moving to screens now?" while leaving neighboring molecules inconsistent.
2. **Immediately scan sibling molecules & primitives** in the same family and across the DS (`SectionTabs`, `TabBar`, `FilterChips`, `Chip`, `Pill`, `ActionButton`, `NavBar`, `Card`, `Badge`, `Input`, shared `*-primitives.css`) — grep for the same removed/changed prop, class, surface variant, or anti-pattern.
3. **Propose a concise Ripple-Review list in your reply** (concrete component/file -> same loophole or inconsistency found -> proposed unification) and explicitly ask the user: **"Align these related molecules now so the DS stays coherent, or defer them and move to screens?"**
4. **Respect Keep-List Lock:** inspect and propose first — do NOT silently rewrite untouched approved sibling molecules until the user confirms (unless they explicitly asked to sweep the whole family).

## 6. Adaptive Project Evolution & Lesson Capture (Mutable Overlay)

Keep the core DS invariants immutable while evolving project-specific DS rules and molecule families from user feedback:
- Whenever the user locks in a strict DS convention (e.g., *"no backdoor badge props on navigation controls"*, or registers a custom sibling family across folders), record it via:
  `node ~/.yokhan-agent/scripts/tpl.mjs evolve record --skill design-system-guard --rule "<rule>" --reason "<user feedback>" [--family "controls:segmented-control.tsx,section-tabs.tsx,chip-filter.tsx"] [--scope project|global-candidate]`
- Active project DS rules and sibling families are auto-loaded by `SessionStart` and the `DS SIBLING-MOLECULE RIPPLE GATE`, and cross-project patterns feed global template upgrades via `tpl.mjs evolve distill`.
