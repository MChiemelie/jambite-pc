---
name: check
description: Confirm a change before merge. `/check verify` drives the real app to prove behavior against the spec (every acceptance criterion met, every surface built). `/check review` runs a senior code review on a fresh model, one that did not write the code. Verify after /develop, review before a PR. Writes to docs/reviews/, never edits code.
allowed-tools: Bash, Read, Grep, Glob, Write, Agent
argument-hint: [verify | review]
---

# check

Confirms a change before merge, in two modes.

## Pick the mode (route before doing anything else)

Type the choice inline (no modal, so it behaves the same in every AI tool):

- **verify** — drive the real running app and prove the feature works against its spec (every acceptance criterion, every surface).
- **review** — senior code review on a fresh model that did not write the code.

## When to run

- `/check verify` after `/develop` to prove the feature works.
- `/check review` before a PR for a senior review.

## Artifact ownership

- Writes to `docs/reviews/`.
- Never edits code.

## Execution

- **verify**: run the real app, exercise each promised behavior and screen against the spec's acceptance criteria, and record pass/fail per criterion.
- **review**: read the diff on a fresh model, flag correctness, security, and convention issues, and write findings to `docs/reviews/`.

## Report

```
## /check verify complete · <feature>

- <criterion> — pass/fail
...
Next: /test <feature>   (if verify passed)
```
