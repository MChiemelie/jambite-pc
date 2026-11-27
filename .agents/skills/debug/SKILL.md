---
name: debug
description: Run /debug to find and fix a bug's root cause: a test failing for an unclear reason, /check verify finding a failure, or behavior being wrong. Runs a reproduce, localize, hypothesize, test, fix, verify loop, makes the minimal fix, and hands a regression test to /test. No features, no extra refactors.
allowed-tools: Bash, Read, Grep, Glob, Write, Edit, Agent
---

# debug

Finds and fixes the root cause of a bug, then hands a regression test to `/test`.

## When to run

- Anytime something is failing, throwing, or behaving wrong. Not tied to project type.
- No scope and no spec needed.

## Execution

Run a disciplined loop:

1. **Reproduce** — confirm the bug and capture the exact failure.
2. **Localize** — narrow to the smallest responsible code.
3. **Hypothesize** — state the likely root cause.
4. **Test** — prove or disprove the hypothesis.
5. **Fix** — make the minimal fix that works.
6. **Verify** — confirm the problem is gone.

Then hand a regression test to `/test` so the same bug cannot return quietly. No features, no extra refactors.

## Report

```
## /debug complete · <the bug, one line>

**Root cause: <the proven cause>. Fixed by <the minimal change, files touched>.**
Next: /test <feature>   (lock in the regression test, added inline or handed over)
Heads up: <same cause also at <where>, fixed too · or a design flaw → /architect <what>>   (omit if none)
```
