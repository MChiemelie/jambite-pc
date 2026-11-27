---
name: develop
description: Run /develop to build a feature, UI or backend, from an approved design, a page, component, API, service, or data slice. If something load bearing is undecided and no spec records it, it stops and routes you to /architect; otherwise it reads the spec plus AGENTS.md, builds, and advances the scope.
allowed-tools: Bash, Read, Grep, Glob, Write, Edit, Agent, AskUserQuestion
---

# develop

Builds a feature, UI or backend, from its spec, runs migrations, and advances the scope.

## When to run

- After the decision exists (a spec).
- It gates to `/architect` if a design is owed.
- Monorepo: builds inside the target workspace using its commands.

## Artifact ownership

- Never writes spec content or deliberates a decision — flags the need and defers to `/architect`.
- Never restructures root `AGENTS.md` (that's `/audit`); new area conventions go via `/sync` afterwards.
- Advances spec status surgically: build start `Proposed` → `In Progress`; build lands (feature → `done`) `In Progress` → `Accepted`. Never edits spec content, only that line.

## Execution

1. **The gate**: before building, ask — would this require inventing something undecided? If yes and no spec records it, stop and offer: send to `/architect`, build directly (nothing to decide), or build now and record an `Assumed` spec.
2. Read the spec (requirements, acceptance criteria, decision, design, build plan) plus `AGENTS.md`.
3. Build from the design source: a connected design tool (Figma), a pasted image (copy faithfully), the existing `design.md` + CSS values, or create a design system first if none exists.
4. On land: advance the spec status, tick the plan parts that landed, update the scope.
5. Derive concrete manual check steps from the acceptance criteria; offer to save them to `verify.md` beside the spec.

## Report

```
## /develop complete

- Spec: docs/specs/<name>.md (In Progress → Accepted)
- Scope: <feature> → done
- Changed: <files>
- Next: /check verify <feature>
```
