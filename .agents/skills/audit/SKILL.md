---
name: audit
description: Run /audit on a greenfield project, an existing codebase with missing docs, or one area (/audit src/auth) to bootstrap the project's AI context, the AGENTS.md files every later skill reads. Writes tool agnostic AGENTS.md plus thin CLAUDE.md pointers, adding only what is missing; never overwrites curated content.
allowed-tools: Bash, Read, Grep, Glob, Write, Edit, Agent, AskUserQuestion
---

# audit

Writes the `AGENTS.md` context files that give every other skill your project's stack, commands, and conventions.

## When to run

- Brownfield: run it first, so every skill understands the project.
- Greenfield: run it after the stack is chosen and the project is scaffolded.
- One area: `/audit src/auth` to document a single area.
- Monorepo: gives each workspace its own nested `AGENTS.md`.

## Artifact ownership

- Writes tool-agnostic `AGENTS.md` plus a thin `CLAUDE.md` pointer beside it.
- Adds only what is missing; never overwrites curated content.

## Execution

1. **Pre-flight**: count source files across common ecosystems (`.ts/.tsx/.js/.jsx/.py/.go/.rs/...`), excluding vendored/generated dirs (`node_modules`, `.git`, `dist`, `build`) and config files.
2. Detect the stack, package manager, test/lint/build commands, and code-organization conventions.
3. Write root `AGENTS.md` (stack, commands, conventions, structure), plus a nested `AGENTS.md` per distinct area if the project has clear areas.
4. Write a thin `CLAUDE.md` pointer to `AGENTS.md`.

## Report

```
## /audit complete

- Root AGENTS.md: written/updated
- Nested AGENTS.md: <list or none>
- Areas documented: <list>
```
