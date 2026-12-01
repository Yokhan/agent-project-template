---
name: ux-browser-audit
description: Audit live web apps, landing pages, and interactive flows in a real browser across desktop and mobile viewports before declaring UI work ready.
---

# UX Browser Audit

HTTP 200 or a green build is NOT proof that a web flow works for a user.

## Audit Checklist

1. **Use a live browser** (`browser` subagent on `Model: "flash"` in Antigravity, or Playwright script):
   - Walk the actual user journey from entry to completion (landing -> CTA -> auth/checkout/action -> return state -> reload).
   - Test both **desktop (`1440x900`)** and **mobile (`390x844`)** viewports.
2. **Inspect rendered visuals critically** (read screenshots via `read_file`):
   - First screen fit (no awkward clipping, readable contrast over video/images).
   - Touch target sizes, hit-testing, scroll/autoplay triggers (do not start animations before the section is visible in viewport).
   - No broken images, console errors, failed network requests, or white/unstyled flashes.
3. **Check edge flows that fail in production:**
   - Returning from external payment/OAuth redirects (must not ask for email/login twice!).
   - Slow connection / cold load behavior (avoid heavy 3D/WebGL stalls when 2D/video works cleanly).
   - Empty states, invalid input errors (explain cause + next action, never bare "Error").
4. **Report findings first:** list concrete defects with viewport, reproduction step, and screenshot reference before summarizing what works.
