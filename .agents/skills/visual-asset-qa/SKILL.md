---
name: visual-asset-qa
description: Critically inspect generated images, sprites, 3D renders, banners, and visual assets against references before shipping. Prevents blind delivery, proportion drift, cutout halos, and wasted batch generations.
---

# Visual & Asset Critical QA

Assume every generated image, sprite, or render has defects until proven clean by direct visual inspection.

## Core Pipeline

1. **1 Pilot / Contact-Sheet First:** before generating a batch (>2 frames, sprites, banners, or characters), generate **one** contact sheet or single pilot asset, verify style/scale/proportions, and get confirmation before scaling to production.
2. **Style-DNA Lock:** if the project defines `.agents/art-style-contract.json` or a project art skill, copy its exact style block and reference anchors. Never leak third-party trademarks/logos from inspiration references.
3. **Mandatory Pixel-Level Self-Critique:** open EVERY generated image via `read_file` and check all 5 axes:
   - **Proportions & Reference Delta:** compare key element ratios and alignment against the reference (use a grid/bounding-box overlay script for architecture, maps, or UI layouts).
   - **Anatomy & Direction:** facing direction, limbs, props, and story continuity across adjacent frames.
   - **Edges & Cutout Hygiene:** check for white/purple/green alpha-cutout halos, clipped edges, or unwanted drop shadows.
   - **Scale & Anchor Consistency:** verify character height and foot/eye anchors stay consistent across animation frames.
   - **Live-UI Fit:** check how the asset actually looks placed over the real screen/background at real size.
4. **Independent `visual-critic` for Key Assets:** for hero banners, landing visuals, or repeated rejections, spawn a fresh subagent (`Model: "flash"`) with ONLY the reference image, the output image, and the brief — instruct it to reject any flaw.
5. **Verdict & Decisive Regeneration:** when `yokhan-visual-qa` hook is active, record `PASS` / `FAIL` / `ESCALATE_USER` via `scripts/asset-qa-verdict.mjs`. On `FAIL`, fix the root prompt/composition error decisively (never resubmit minor wording tweaks 5 times; escalate honestly after 3 failed attempts).
