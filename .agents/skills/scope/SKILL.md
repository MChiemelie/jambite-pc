---
name: scope
description: Run /scope to turn a product idea into a living, coarse scope in docs/scope/ and keep it current: plan a new product, plan the next slice, enroll one named feature, or run with no argument to reconcile after shipping and queue what is next. Seeds WHAT to build; /architect designs, /develop builds.
allowed-tools: Bash, Read, Grep, Glob, Write, Edit, Agent, AskUserQuestion
---

# scope

Turns an idea into a living, coarse plan of what to build and in what order, and keeps it current as you ship.

## When to run

- To start a new product or plan the next slice.
- Greenfield: run it first.
- Brownfield: it enrolls what already exists, then plans the new work.
- Monorepo: writes one scope per workspace.

## Artifact ownership

- Writes `docs/scope/`.
- New features start `planned`. Brownfield: also enroll features already there as `existing` (complete) or `in-progress` (partial) — the only other statuses `/scope` writes.
- `/develop` advances pipeline built work (`planned` → `in-progress` → `done`); `/sync` reconciles against the diff.

## Execution

1. Read `AGENTS.md` for project context (stack, commands, conventions).
2. Determine the mode: new product, next slice, enroll one named feature, or reconcile (no argument).
3. Write the scope to `docs/scope/` — per feature: a heading, intent, "Done when", checkbox tasks, and a pointer line to its spec.
4. Recommend a workflow depth (`Prototype` / `Alpha` / `Beta` / `GA`) as the project default and record the pick.
5. Emit the `## /scope complete` report block.

## Report

```
## /scope complete

- Scope: docs/scope/<name>.md
- Features planned: <n>
- Suggested depth: <Prototype|Alpha|Beta|GA>
- Next: /architect <feature>
```
