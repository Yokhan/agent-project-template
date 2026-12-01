---
name: design-system-guard
description: Enforce design-system tokens, component reuse, subtraction-first UI hygiene, and Storybook-to-app parity when designing, building, or reviewing interfaces.
---

# Design System Guard

Use whenever creating or editing UI screens, components, styles, or Storybook catalogs.

## Hard Rules

1. **Tokens & components first:** never hardcode off-system colors, shadows, borders, radii, or font sizes. Inspect existing design tokens and components before writing CSS/JSX.
2. **Subtract before adding:** remove redundant labels, nested borders ("frame inside frame"), unnecessary pills, and decorative clutter. External catalog labels/headers stay outside the previewed component frame (Figma-style).
3. **Full state coverage:** verify interactive components across Default, Hover, Active, Focus, Disabled, Loading, Error, and Empty states.
4. **Responsive & safe-area discipline:** design for both desktop (`1440x900`) and mobile (`390x844` / Telegram WebView safe areas). Never allow unintended horizontal scroll, clipped text, or next-section bleed on full-screen hero blocks.
5. **Storybook / catalog parity:** when live UI changes in production, sync the design-system catalog so they do not diverge. Conversely, verify that updated DS components actually render in the live app (`Runtime Wiring Proof`).
6. **Protect accepted screens:** check `docs/accepted-locks.json` before touching headers, cards, or layouts the user already approved. Do not silently restyle an approved neighbor block while fixing content.
7. **Structural critique response:** if the user says a layout looks generic, cramped, or off-brand, fix composition, hierarchy, spacing, and typography structurally rather than making timid 2px tweaks.
