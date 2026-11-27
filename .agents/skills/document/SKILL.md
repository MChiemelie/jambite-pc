---
name: document
description: Run /document `pr` | `changelog` | `release-note` | `postmortem` (or let it ask) to write the human facing prose about a change. Drafts from the real commits and diff, writing to the right place. Does not write code, tests, or specs.
allowed-tools: Bash, Read, Grep, Glob, Write, Edit, Agent, AskUserQuestion
argument-hint: [pr | changelog | release-note | postmortem]
---

# document

Writes the human-facing prose (PR, changelog, release note, postmortem) from the real diff.

## When to run

- A finished change needs writing up. Any project type.

## Execution

1. Pick the kind (or let it ask): `pr`, `changelog`, `release-note`, `postmortem`.
2. Gather the real commits and diff; if large (>25 files), offload reading to a scout subagent.
3. Read `AGENTS.md` (or `CLAUDE.md` fallback) for project name/conventions, plus recent spec paths for the "why".
4. Write to the right place: PR body, `CHANGELOG.md`, `docs/releases/`, `docs/postmortems/`.

## Boundaries

- Does not write code, tests, or specs.

## Report

```
## /document complete

- Kind: <pr | changelog | release-note | postmortem>
- Written to: <path>
```
