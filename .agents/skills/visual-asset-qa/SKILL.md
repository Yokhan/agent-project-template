---
name: visual-asset-qa
description: Critically inspect generated images, sprites, 3D renders, banners, and visual assets against references and the user's Keep-List before shipping. Enforces Fail Closed on quota errors, real reference grounding, 0.5s Silent Test, and independent visual-critic verification after rejections.
---

# Visual & Asset Critical QA

Assume every generated image, sprite, or render has defects until proven clean by direct visual inspection against the reference AND the user's explicit constraints.

## 1. Pre-Generation Grounding (Before Generating Anything)

1. **Delta & Keep-List Lock:** explicitly list what is **FROZEN (`KEEP`)** — camera angle/pose, architecture, chosen illustrations, brand palette, real code geometry (`RIGHT_W`, exact floors/slots from source code) — vs the **single axis being changed (`CHANGE`)**. Never mutate frozen axes while iterating on style or lighting.
2. **Real Reference Grounding:** fetch/inspect real visual references (repo assets, `stash`, or web references) and exact code dimensions **before** writing prompts. Never fabricate a guessed mockup layout (`680x1440` when real code is `396px`) as a generator anchor.
3. **1 Pilot / Contact-Sheet First:** before generating a batch (>2 frames, sprites, banners, or characters), validate **one** pilot/contact sheet first.
4. **Fail Closed on `429` / `503` Quota Errors:** if `image-generator` / `generate_image` hits quota exhaustion or capacity errors, **STOP and report the blocker honestly**. **NEVER** secretly fake missing renders with OpenCV filters (`Canny`, `Sobel`, brightness hacks) over previously rejected images!

## 2. Production Hygiene (Cutouts, Before/After & UI)

- **0.5-Second Silent Test («немой тест»):** for Before/After visuals, hide the captions — the state transition (pose, clothing, prop, lighting/mood) must read unmistakably in 0.5s.
- **Cutouts & Real UI:** remove studio backgrounds with neural matting (`rembg` `birefnet`/`isnet`), never harsh OpenCV threshold erosion; **never** let an image generator hallucinate fake phone/app UI — composite fresh real screenshots (`2x` HiDPI) instead.
- **Relight / Inpaint Preservation Check:** when the user asks only to adjust lighting, surface material, or one isolated object on an approved scene/architecture, verify that untouched silhouettes, fixtures (e.g., lanterns, framing, facing direction), and palette remained intact before presenting.
- **Style-DNA Lock:** if `.agents/art-style-contract.json` or a project art skill exists, honor its contract without leaking third-party logos or forcing architectural clichés when the user asked for rendering style only.

## 3. Mandatory Critical Inspection (Zero Rubber-Stamping)

Open EVERY real generated asset via `read_file` and verify **6 axes**:
1. **User Keep-List & Constraints Match:** did we preserve every frozen input (pose, architecture, chosen assets, no unrequested gold/recoloring)?
2. **Proportions & Real Code Geometry:** compare key ratios against reference and real production dimensions (not a fake preview).
3. **Lighting, Volume & Surface Quality:** directional form lighting without flat `+Z` cardboard washout, noisy brick clutter, or glossy CGI soap (`мыльцо`).
4. **Anatomy, Props & Story Continuity:** hands, faces, facing direction, single clear focal prop.
5. **Edges & Cutout Hygiene:** zero alpha halos, clipped limbs, or fake shadows.
6. **Live-UI Fit:** check at the project's target viewport(s) (`2x` HiDPI).

## 4. Mandatory Fresh `visual-critic` After Rejections (No Self-Approval)

- After **any user rejection** (or for hero banners / landing key art), **do NOT self-certify `PASS`** — spawn a fresh read-only `research` subagent (`Model: "flash"`) with ONLY the reference image, the output image, and the user's exact Keep-List + critique, instructed to reject any violation.
- When `yokhan-visual-qa` hook is active, record honest `PASS` / `FAIL` / `ESCALATE_USER` verdicts. **NEVER** strip real defects into `--defects "none"` just to bypass a rejected `PASS`. After 3 failed attempts on the same visual problem, stop and escalate honestly with 2–3 structural options.
