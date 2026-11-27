---
name: architect
description: Run /architect when choosing between approaches, designing a feature or page, picking a tech stack, or when /develop says a decision is owed, anytime a load bearing technical decision is unmade. Asks deep questions, recommends an answer, and writes a build spec to docs/specs/. Owns all spec files.
allowed-tools: Bash, Read, Grep, Glob, Write, Edit, Agent, AskUserQuestion
---

# architect

Runs a deep design conversation and writes the decision as a build spec.

## When to run

- A load-bearing choice is unmade (a stack, a data model, a provider, a page design).
- `/develop` says a decision is owed.
- Greenfield: it decides the stack first.
- Monorepo: reads the target workspace's stack.

## Artifact ownership

- Owns all spec files in `docs/specs/`.
- Creates a spec as `Proposed` (decided but not yet built); a spec documenting already-shipped work is born `Accepted`.
- Never advances the status line — `/develop` does that (`Proposed` → `In Progress` → `Accepted`).
- Only `architect` writes spec content, clears an `Assumed` mark, or marks a replacement.

## Execution

1. **Pre-flight**: read `AGENTS.md` (or `CLAUDE.md` fallback) for context; count source files to decide whether to offload reading to a scout subagent.
2. Run the design interview: ask only what the user alone knows, recommend the rest, and name the source of every value a feature must produce.
3. Check whether a close spec already exists; if so ask whether this is new, an update, or a replacement.
4. Write the spec to `docs/specs/` (requirements + acceptance criteria, the decision, the design, an ordered build plan), status `Proposed`, linked to the matching scope row.

## Report

```
## /architect complete

- Spec: docs/specs/<name>.md (Proposed)
- Decision: <one line>
- Linked scope: <feature>
- Next: /develop <feature>
```
