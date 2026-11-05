# Execution and Acceptance Split

Applies to every project run in this workspace: council planning, Orca execution, and the review that closes a task.

## Why the split exists

Execution and acceptance fail for different reasons. Execution fails from slow models and vague scope; acceptance fails from reviewers who are rushed, uninformed, or worse — the author of the artifact. Separating the two makes each side cheap to run and hard to fake.

## Assignment

| Layer | Who | Mode |
|---|---|---|
| Execution | fastest sufficient executor (DeepSeek-class worker via Orca) | `execute` |
| Technical acceptance | `council-engineer` on a strong reviewer model | `review` |
| Independent acceptance | `auditor` service on the same class of model | `review` |
| Product acceptance | `council-po` / `council-market` | `review` |

Review roles carry `allowed_modes: ["review"]` in the role manifest. Do not widen a review role to unblock delivery; add an executor instead.

## Handoff packet (executor → reviewer)

Every handoff states, in the message itself:

1. Root and branch; base commit the work starts from.
2. Exact path set, or the rule that selects it.
3. Commands run and their exit status.
4. Where the evidence lives (paths, not descriptions).
5. What the executor did **not** do: untouched foreign files, skipped checks, unrun suites.
6. Timebox and the state to report when it expires.

Missing any item means the reviewer answers `blocked`, not `accepted`.

## Acceptance checklist

- Artifact identity: commit SHA, tree or file list, remote SHA read back after push.
- Check identity: every cited check ran on that artifact, not on a neighbouring tree.
- Evidence freshness: the read happened after the last mutation of the artifact.
- Boundary check: excluded files, private data, and foreign WIP are still excluded.
- Honest status: `done` only when each named criterion is proven; otherwise `blocked` with the exact gap.

A verdict names the artifact and the evidence read. An opinion without both is not a verdict.

## Shell hooks

Hooks are process instrumentation, not enforcement. They stay inert until the `(event, command)` pair is allowlisted, and the allowlist is per profile.

- `hermes hooks list` shows config plus allowlist status.
- `hermes hooks doctor` requires: script present and executable, allowlisted, unchanged since approval, and a clean synthetic run.
- Runtime proof is a log line from a real session. A synthetic probe row proves the script works, not that the event fires.
- A hook that only logs metadata is an observer. It does not block, rewrite, or continue work; never describe it as a controller.

## Logging, committing, pushing

- Every material action gets a dated log entry: root, command, exit status, effect.
- Commit per project on a dedicated branch with an explicit path list; never `reset`, `clean`, `force`, or `add -A` over foreign work.
- Push, then read the remote ref back and compare with the local SHA. Only then is publication a fact.
- Preserve foreign dirty files, private databases, secrets, and mixed indexes. Out-of-scope paths do not move, even when they look related.

## Anti-patterns

| Anti-pattern | Consequence |
|---|---|
| Reviewer edits the artifact | Independence lost, defects become self-accepted |
| Executor signs off its own work | No adversarial read |
| "Configured" reported as "working" | Dead instrumentation believed to be live |
| Synthetic test cited as runtime proof | Event delivery never verified |
| Push reported from exit code | Remote state may differ |
| Deadline widens a review role | Acceptance silently becomes execution |
| Baseline PASS reused for a narrower change | Unproven tree accepted as proven |
