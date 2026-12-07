---
name: ux-browser-audit
description: Audit live web apps, landing pages, and interactive flows in a real browser for Tier 2/3 changes (new screens, responsive layouts, critical flows, releases). Skip for minor Tier 1 copy/color/spacing tweaks.
---

# UX Browser Audit

HTTP 200 or a green build does not prove a live web flow works — but browser sessions are expensive, so scope them strictly to risk.

## Viewport Selection (Match Project Focus — Do Not Open Both by Default)

Check `.agents/visual-qa.json` `"viewports"` first; if unset, infer from project spec/stack:
- **Desktop-focused** *(desktop apps, admin panels, dev tools, desktop web)* → **`1440x900` only**.
- **Mobile-focused** *(mobile-first apps, Telegram Mini Apps, Android/iOS webviews)* → **`390x844` only**.
- **Dual-platform** *(public landings, responsive web apps serving both)* → open **both** ONLY on Tier 2 responsive/CSS changes or Tier 3 releases.

## When to Run vs Skip

- **SKIP (Tier 1):** minor text, color, icon, or small spacing tweaks on an already-working screen the user is watching live (unless the user explicitly asked for a screenshot/audit).
- **TARGETED (Tier 2 — feature / layout fix):** open ONLY the changed screen/flow in `browser` (`Model: "flash"`) at the project's primary viewport (add secondary viewport only for dual-platform responsive/CSS changes).
- **FULL AUDIT (Tier 3 — new flow, landing, auth/checkout, or pre-deploy):** walk entry → CTA → action → reload across the project's target viewport(s) **once** before shipping.

## Audit Checklist

1. **Rendered visuals (`read_file` on screenshots):** first-screen fit, contrast over media, touch targets, scroll/autoplay triggers, zero broken images, console errors, failed network requests, or unstyled flashes.
2. **Post-CTA & form-submit destination proof:** never stop at "form filled / button clicked" — explicitly verify the actual destination screen, URL, and rendered data *after* submit/completion (e.g., finishing an onboarding quiz must actually open the home/result screen).
3. **Auth / dev-bypass hygiene:** when testing gated screens locally, prefer dev-seed / `?demo=` / mock-auth helpers over repeatedly asking the user to manually re-login inside the browser sandbox.
4. **Production edge flows (Tier 3):** returning from payment/OAuth redirects (no duplicate login prompts), cold-load performance, empty/error states (cause + next action, never bare `"Error"`).
5. **Report defects first:** viewport, reproduction step, and screenshot reference before summarizing what works.
