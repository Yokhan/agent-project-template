---
name: russian-copy-editing
description: Auto-activate for ANY Russian user-facing text — landing headlines, descriptors, UX copy, emails, Telegram DMs, posts, articles, and client reports — INCLUDING when shortening or adjusting copy during CSS/layout work. Grounds in real owner voice samples, 5-step audience value congruence, and Ilyakhov plain language.
---

# Russian Copy, Value Congruence & Editorial Craft

Use for **every** Russian user-facing headline, subheadline, card descriptor, CTA, DM, post, article, or client report — **including when shortening copy during a CSS/layout tweak**. Never treat product copy as "quick routine" and chop it into robotic filler.

## 1. Ground in Real Voice Samples First (Before Drafting)

1. **Read real examples of how the owner actually writes** (e.g., `*-replies-kb.json`, `project-*voice*` skill, or already-accepted copy in the repo) — do **not** read only abstract prescriptive rulebooks and output stiff corporate templates.
2. Check project typographic and product boundaries (em-dash bans, spoiler rules, calendar relevance).

## 2. 5-Step Value Congruence Check (Before Writing Offers / Slides / Cards)

1. **Segment & Entry Point:** who is reading this exact block?
2. **Life Value (Reader's World):** lead with the real outcome in the person's life — never internal process jargon or a dry feature dump.
3. **Real Barrier:** address why they haven't solved it yet (time, overload, friction, skepticism).
4. **Congruent Mechanism:** the subheadline/descriptor MUST prove **the exact promise in the H1** — never glue a random unrelated feature under a headline, and never invent unshipped automation.
5. **Preserve Supported Value When Shortening:** when trimming text to fit a viewport/height, cut repetition and scaffolding first — **never** strip concrete differentiators or proof into generic fluff.

## 3. Ilyakhov Plain Language & Anti-Spam Rules

- **Zero pseudo-scientific / corporate jargon:** replace medical/marketing bird-language with concrete human Russian (*«в суставной смазке лопаются пузырьки газа»*, not *«кавитация синовиальной жидкости»*; zero *«инновационное решение нового поколения»*).
- **First sentence = verdict/value:** no warm-up fluff; keep paragraphs scannable (2–3 lines max).
- **Atomic lists (1 bullet = 1 entity):** never glue two distinct options into one bullet with «или»; start action lists with active imperative verbs.
- **Telegram / Messenger DMs:** write like a real human friend — never newsletter walls with emoji-terminated lines or raw spammy `https://.../buy?promo=...` links; verify Open Graph (`og:image`, `og:title`) before sharing links, and wrap promo codes in copyable inline code (`` `CODE` ``).
- **Client work reports:** default to `Что было -> Что стало -> Что это даёт -> Что дальше / риски`.
- **Optional primary writing library:** `node ~/.yokhan-agent/scripts/tpl.mjs writing-library status|search|read` (non-blocking if absent).
- **Independent edit for flagship copy:** pass high-stakes landing/campaign drafts + facts to a fresh read-only reviewer subagent (`Model: "flash"`).
