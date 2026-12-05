# Release v7.3.0 — Anti-Drift Keep-List Lock, Fail Closed, LitAi & 3D Skills, and Clean Hook Precision

## Summary
Directly addresses recurring failures discovered in forensic analysis of 17 main Antigravity chats (350 sessions):

1. **Anti-Drift Core Invariants (`AGENTS.md`):**
   - **Delta & Keep-List Lock:** explicitly separates `KEEP` (frozen user inputs, approved elements, camera pose, architecture, chosen assets, tuned parameters) from `CHANGE` (only the requested/broken axis); prefers targeted `edit_file` over full-file `write_file` rewrites on tuned code.
   - **Fail Closed:** stops and reports `429`/`503` quota errors or missing inputs honestly — bans secret OpenCV filter hacks over rejected images, fabricated mockup geometry, or padded filler slides.
   - **Ground Before Creating:** requires loading `russian-copy-editing` + real owner writing samples even during layout/UI tweaks, and checking real references / code geometry / working components before generating.
2. **Two New Cross-Project Reusable Skills (15 total skills in Global Hub):**
   - **`narrative-and-storyboard-craft`** (distilled from `LitAi` `WEAK_VS_STRONG_TECHNIQUES.md`, McKee, Snyder, Truby, Aristotle): polarity shifts, The Gap, Weakness/Need/Desire/Ghost archetypes (no saccharine clichés), dynamic frame count (anti-padding law), and mandatory Weak-vs-Strong audit pass.
   - **`3d-cad-and-render-pipeline`** (distilled from `yokhan-3d-glb-pipeline` & GATES 3D lessons): references -> exploded diagram + 6-view turnaround -> B-Rep CAD (`build123d`) for hard-surface -> directional 45°+rim+AO lighting -> unified GPU runtime + local AMD RX 550 vs Colab routing + Windows IPv4 preview server.
3. **Upgraded `russian-copy-editing` & `visual-asset-qa`:**
   - `russian-copy-editing` now incorporates 5-step Value Congruence (`yokhan-audience-value`), Ilyakhov plain language & atomic lists (`yokhan-voice-writer`), real owner sample grounding, and non-spammy Telegram formatting.
   - `visual-asset-qa` adds Keep-List Lock, Fail Closed on `429`/`503`, 0.5s Silent Test, `rembg` / real UI screenshots, and mandatory fresh `visual-critic` (`Model: "flash"`) after any user rejection.
4. **High-Precision Hook Fixes (`visual-qa-core.mjs`, `hook-core.mjs`, `linked-projects-core.mjs`):**
   - `visual-qa-core.mjs` ignores preview/comparison/sheet/proof images (`IGNORED_PREVIEW_RE`) and automatically yields when a workspace defines its own `enforce-asset-critical-qa` hook (eliminating dual verdict hoops in `LisitsaProject`).
   - `hook-core.mjs` tracks strictly session-owned mutations (`didMutate`) so read-only `browser`/`image-generator`/`research` subagents are never blocked by concurrent parent/sibling edits in the same repo, and warns when `tasks/pinboard.md` is >3 days behind the latest commit.
   - `linked-projects-core.mjs` caps advisory `watch`-only `CROSS-PROJECT SYNC` to **at most once per link per session** (eliminating 12–19× repetitive blocks while preserving strict blocking on deterministic `mirrors`, `references`, and `checkScript`).
