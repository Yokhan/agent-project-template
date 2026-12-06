---
name: design-system-guard
description: Enforce design-system tokens, component reuse, subtraction-first UI hygiene, and Storybook-to-app parity when designing, building, or reviewing interfaces.
---

# Design System Guard

Use whenever creating or editing UI screens, components, styles, or Storybook catalogs.

## Hard Rules

1. **Tokens & components first:** never hardcode off-system colors, shadows, borders, radii, or font sizes; inspect existing tokens and components before writing CSS/JSX.
2. **Subtract before adding:** remove redundant labels, nested borders ("frame inside frame"), unnecessary pills, and decorative clutter. External catalog headers stay outside component frames (Figma-style).
3. **State coverage:** cover interactive states (Default, Hover, Active, Focus, Disabled, Loading, Error, Empty).
4. **Responsive & safe-area discipline:** design for desktop (`1440x900`) and mobile (`390x844` / Telegram WebView safe areas) with zero horizontal scroll, clipped text, or next-section bleed.
5. **Storybook ↔ app parity:** keep live UI and design-system catalog in sync, and verify updated components render in the real app (follow `AGENTS.md` Verification Tiers — do not open the browser on every minor token/copy tweak).
