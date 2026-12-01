---
name: russian-copy-editing
description: Write or edit Russian landing pages, marketing copy, product explanations, emails, posts, and client reports using clear information style, preserved product value, and project brand voice.
---

# Russian Copy & Editorial Craft

Use for substantive Russian marketing, product, explanatory, or client communication text. Skip for code-only changes or brief status acknowledgements.

## Principles

1. **Write in the reader's world:** lead with concrete user value, emotion, and outcome — never a dry feature list or generic category clichés that any competitor could claim.
2. **Preserve supported product value:** when shortening copy, keep the real differentiators, proof, and reader action intact. Never invent facts, metrics, reviews, or unverified claims.
3. **Respect product boundaries & timing:**
   - Do not spoil core product surprises or mechanics on public landing pages unless explicitly asked.
   - Check seasonal/calendar relevance (do not write "end of December" copy in November).
   - Check the project's voice guide (`project-*voice*` skill if present) and typographic bans (e.g., em-dash limits).
4. **Clean Russian syntax:** active verbs, concrete actors, short scannable paragraphs, zero corporate speak ("инновационное решение нового поколения"), zero English calques.
5. **Client work reports:** default to `Что было -> Что стало -> Что это даёт -> Что дальше / риски`.
6. **Optional primary writing library:** if the user explicitly wants deep Ilyakhov editorial grounding (or for flagship landing pages/articles), query the optional local store without blocking if absent:
   `node scripts/tpl.mjs writing-library status` / `search "<topic>"` / `read <source>`.
7. **Independent edit for flagship copy:** for high-stakes landing pages or campaigns, pass the exact draft + facts to a fresh read-only reviewer subagent (`Model: "flash"`) to catch weak hooks, repetition, or drifted claims.
