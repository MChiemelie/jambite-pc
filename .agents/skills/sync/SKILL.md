---
name: sync
description: Run /sync as the last step after a change is complete, around merge, to keep durable knowledge current. Updates root and nested AGENTS.md, reconciles the scope from repo evidence, and flags specs the change made stale. Surgical edits only: it adds lines, and rewrites single lines it owns. Never a whole section, never curated prose.
allowed-tools: Bash, Read, Grep, Glob, Write, Edit, Agent
---

# sync

Reconciles `AGENTS.md`, the scope, and spec statuses to what the repo now shows.

## When to run

- The last step around merge.
- Monorepo: reconciles the right workspace.

## Boundaries

| Action                               | /sync             | Owner      |
| ------------------------------------ | ----------------- | ---------- |
| Edit existing root/nested AGENTS.md  | ✅ maintains      | /sync      |
| Edit a spec's content / supersede it | ❌ flags as stale | /architect |

Surgical edits only: add lines, rewrite single lines it owns. Never a whole section, never curated prose.

## Execution

1. Scope the change set (per-file status); keep dependency-manifest changes in a separate list for tool discovery.
2. Locate context files and specs (paths only); read root `AGENTS.md` now to anchor.
3. Discover Agent Skills / MCPs for newly added tools; offer, never auto-install.
4. Do the maintenance: `Edit` existing docs/scope/spec `**Status**:` lines; `Write` only a net-new-area nested `AGENTS.md`.
5. Relay the result.

## Report

```
## /sync complete

- AGENTS.md: <updated areas>
- Scope: <reconciled>
- Stale specs: <list or none>
- Assumed, not ratified → /architect: <file>
- Context gap → /audit: <area>
```
