---
name: image-prompt-craft
description: Auto-activate BEFORE every generate_image / image-generator call (Nano Banana / Gemini Image). Replaces weak auto-prompting with Reference-First style transfer (ImagePaths role isolation), literal plane-by-plane scene blueprints, directional lighting separation, and Keep-List delta editing.
---

# Image Prompt Craft (Gemini / Nano Banana Best Practices)

Google's default auto-prompting and buzzword-stuffed text prompts produce generic "AI slop", style drift, and empty scenes. Gemini Image is a **native multimodal semantic parser** — always build prompts intentionally using one of the 3 modes below.

## 1. Choose the Mode Before Writing a Single Word

### Mode A — Reference-First (PREFERRED whenever a style/object ref exists; `ImagePaths` max 3)
Gemini transfers **medium, palette, materials, and lighting** from input images far more accurately than from text alone.
1. **Pure-Medium Rule (Zero Style Bleed!):** NEVER pass a flat 2D line-art/sketch image in `ImagePaths` just for *composition* when generating a 3D/photorealistic render — its 2D outlines will bleed into the 3D surface. Put **ONLY references matching the target medium/style + exact product/prop refs** into `ImagePaths`; transfer composition via the text plane blueprint!
2. **Explicit Role Assignment at the Top of the Prompt:**
   - Assign every attached image an explicit job and boundary:
     - `Image 1 (Exclusive Style/Material/Lighting Reference): transfer ONLY the artistic medium, material textures, lighting treatment, and color discipline. DO NOT copy its background, setting, or subject.`
     - `Image 2 (Subject / Product Prop Reference): preserve its exact silhouette, proportions, and branding colors.`
3. **Brief Style Anchor + Full Focus on Scene Content:**
   - Keep a short 2–3 material anchor in text (e.g., *"bead-blasted satin aluminum, matte technical nylon, bold editorial color blocking"*) so you can steer palette variations cleanly, and spend **80% of the prompt describing literally what enters the frame plane by plane**.

### Mode B — Zero-Ref Structured Sketch (when no reference image exists yet)
Never send a vague 1-sentence brief. Write a literal **5-Layer Scene Director Blueprint («От общего к частному, по планам»)**:
1. **General Frame & Camera:** aspect ratio (`9:16` / `16:9` / `1:1`), shot type (`medium shot`, `low-angle`, `macro`), camera lens/optics (`35mm f/1.8` or pure 3D PBR / vector / watercolor medium), hero scale (`%` of frame), exact 3–4 color palette + proportions.
2. **Background Plane:** literal physical surface/environment, horizon/depth, and exact elements anchoring corners/edges (never leave an empty undefined void unless intentionally studio-clean).
3. **Midground Plane (Hero & Living Action):** literal anatomy, clothing/materials, pose, expression, and active interaction (prefer `>=2` interacting elements or concrete prop action over a static standing mannequin).
4. **Foreground Plane & UI Safe Zone:** closest objects to the lens + calm/dark breathing room where live UI text/buttons will sit. **For UI banners/cards, require ZERO baked text, letters, numbers, or frame borders** (unless exact in-scene signage is explicitly requested in quotes `"..."` with typography style).
5. **Lighting & Plane Separation:** explicitly separate **Foreground / Midground / Background** with light and contrast — directional 45° key light + distinct rim light separating silhouette from background + atmospheric falloff + tactile micro-textures (chamfers, fabric weave, condensation, ceramic sheen, film grain).

### Mode C — Conversational Delta Edit (When an Image Is 80%+ Right)
Do **NOT** restart from scratch! Attach the best prior generation in `ImagePaths` and explicitly split:
- **`KEEP EXACTLY:`** frozen style, character identity, framing, architecture, approved fixtures, lighting direction.
- **`CHANGE ONLY:`** the single requested/broken detail (or localized relight/recolor).

## 2. Hard Prompting Laws (Anti-Slop & Anti-Trap)

1. **Literal Physical Inventory — Zero Abstract Buzzwords:** replace vague words (*"epic", "premium", "museum depth", "rich density", "4k masterpiece"*) with what physically sits on screen. If you cannot describe the objects literally by plane, you cannot generate them accurately.
2. **Domain Metaphor Translation:** translate every concept into the product's real world and audience values — never let foreign clichés slip in (e.g., no medieval churches, priest robes, or antique keys in a modern fitness product).
3. **Positive Framing:** describe what *is* in the frame (*"calm dark obsidian lower-center falloff"*, *"empty sunlit concrete court"*) rather than piling up `"no X, no Y"`.
4. **Banned Prompt Traps:**
   - **NEVER write `"minimalism"`** when you need rich symbolic density — Gemini literally strips the scene bare.
   - **NEVER write `"wedge"` or `"triangle"`** to describe a dark UI safe-zone gradient — Gemini draws a literal hard black geometric triangle! Use *"soft natural shadow falloff across the lower-center 25%"*.
   - Check `.agents/art-style-contract.json` or `project-*` art skills first — if a project JSON schema or prompt compiler exists, use it instead of freeform text.

## 3. Adaptive Project Evolution & Lesson Capture (Mutable Overlay)

Keep the core laws above immutable, while adapting this skill to each project from live user feedback:
- **Check project overlay first:** `.agents/skill-overrides/image-prompt-craft.json` (auto-injected on `SessionStart` and enforced live in `PreToolUse`).
- **Capture accepted feedback immediately:** whenever the user approves a project-specific style rule, preferred reference, or recurring prompt ban (e.g. *"never use neon glow in this brand"*), run:
  `node ~/.yokhan-agent/scripts/tpl.mjs evolve record --skill image-prompt-craft --rule "<rule>" --reason "<user feedback>" [--ban "<regex>"] [--ref "<path>"] [--scope project|global-candidate]`
- This mutates ONLY the project's `.agents/skill-overrides/image-prompt-craft.json` (activating live `PreToolUse` protection immediately) AND logs a privacy-safe record to `~/.yokhan-agent/logs/lessons-journal.jsonl` so patterns recurring across `>=2` projects can be promoted into the global template via `tpl.mjs evolve distill`.
