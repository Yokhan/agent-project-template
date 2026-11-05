---
name: codex-execution-acceptance-split
description: "Use when deciding who executes work versus who accepts it, when assigning models to roles, or when enabling shell hooks. Separates execution from acceptance and requires runtime proof for hooks."
---

# Execution and Acceptance Split

## Rule 1 — Execution and acceptance are different jobs

Execution produces the artifact. Acceptance judges it. One role does not do both, and a reviewer never gains execution rights by being senior.

- Execution belongs to the fastest executor that can do the work with evidence (in this workspace: DeepSeek-class workers through Orca).
- Acceptance belongs to the strongest reviewer available (in this workspace: Sol-class models in `council-engineer` and the `auditor` service).
- Review roles stay `allowed_modes: ["review"]`. Do not widen them to close a deadline.

Why: a strong model spent on execution is slower and blocks the queue; a weak model spent on acceptance lets broken work pass.

## Rule 2 — Acceptance is a record, not an opinion

A verdict is only valid with the artifact identifier and the evidence that was read:

- exact commit SHA, branch, and remote SHA read back after push;
- exact file list or path set actually changed;
- the command and its real exit status for every check cited;
- for UI, an opened rendered screen; for media, measured counters — not a build log.

"Looks fine" and "tests passed somewhere" are not verdicts. If the reviewer cannot name what it read, the answer is `blocked`.

## Rule 3 — A green check on a different tree is not acceptance

Validated-baseline PASS does not transfer to a narrower or wider change set. Before accepting, state which tree the check ran on and confirm it equals the accepted commit. When they differ, the honest status is `blocked`, and the gap is named, not averaged away.

## Rule 4 — Shell hooks are inert until allowlisted

Configuring a hook is not enabling it. A hook whose `(event, command)` pair is absent from the allowlist is skipped at runtime, usually with only a log line.

1. `hermes hooks list` — confirm the event and the allowlist status.
2. `hermes hooks doctor` — require exec bit, allowlist, unchanged script since approval, clean synthetic run.
3. Prove a real firing: one entry in the hook log from a real turn, with a real session id. A synthetic `probe-session` row is not proof.

Never approve "all hooks" when one pair was requested. Never report hooks as working on the strength of a config edit.

## Rule 5 — Log, commit, push, and do not improvise

- Write a dated log line for every material action: what ran, on which root, exit status, what changed.
- Commit in the owning project only, on a dedicated branch, with an explicit path list. Never `reset`, `clean`, `force`, or `add -A` over foreign work.
- Push, then read the remote SHA back and compare. A push command that exited zero is not proof of the remote state.
- Preserve foreign dirty files, private databases, secrets, and mixed indexes. If a path is not in the approved set, it does not move.

## Anti-patterns

| Anti-pattern | Why it fails |
|---|---|
| Reviewer starts fixing the artifact | Loses independence; acceptance becomes self-review |
| Executor accepts its own result | No adversarial read; defects ship |
| "Hook configured" reported as "hook working" | Config without allowlist is dead code |
| Synthetic hook run cited as runtime proof | Proves the script runs, not that the event fires |
| Push reported from command output alone | Remote can reject or land elsewhere |
| Deadline used to widen a review role | Converts acceptance into execution silently |
