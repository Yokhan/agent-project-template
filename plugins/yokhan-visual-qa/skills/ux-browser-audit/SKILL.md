---
name: ux-browser-audit
description: Audit live web apps, landing pages, and interactive flows in a real browser for Tier 2/3 changes (new screens, responsive layouts, critical flows, releases). Skip for minor Tier 1 copy/color/spacing tweaks.
---

# UX Browser Audit

HTTP 200 or a green build does not prove a live web flow works — but browser sessions are expensive, so scope them strictly to risk.

## When to Run vs Skip

- **SKIP (Tier 1):** minor text, color, icon, or small spacing tweaks on an already-working screen the user is watching live (unless the user explicitly asked for a screenshot/audit).
- **TARGETED (Tier 2 — feature / layout fix):** open ONLY the changed screen/flow in `browser` (`Model: "flash"`). Check mobile (`390x844`) ONLY if CSS layout, breakpoints, or responsive components changed.
- **FULL AUDIT (Tier 3 — new flow, landing, auth/checkout, or pre-deploy):** walk entry → CTA → action → reload across **both** desktop (`1440x900`) and mobile (`390x844`) **once** before shipping.

## Audit Checklist

1. **Rendered visuals (`read_file` on screenshots):** first-screen fit, contrast over media, touch targets, scroll/autoplay triggers, zero broken images, console errors, failed network requests, or unstyled flashes.
2. **Production edge flows (Tier 3):** returning from payment/OAuth redirects (no duplicate login prompts), cold-load performance, empty/error states (cause + next action, never bare `"Error"`).
3. **Report defects first:** viewport, reproduction step, and screenshot reference before summarizing what works.
