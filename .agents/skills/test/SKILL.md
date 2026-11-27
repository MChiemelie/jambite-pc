---
name: test
description: Run /test to write a test suite for code you just built or changed, after implementing a feature, route, or fix. Targets uncommitted changes automatically, reads test preferences.json for your framework (asks and saves it if absent), and picks the right strategy per file: happy path, edge cases, error states, accessibility.
allowed-tools: Bash, Read, Grep, Glob, Write, Edit, Agent, AskUserQuestion
---

# test

Writes a test suite for the code you just changed, and saves your framework choice.

## When to run

- After building a feature or fixing a bug.
- Monorepo: resolves the framework per package.

## Execution

1. Target uncommitted changes automatically.
2. Read `test preferences.json` for the framework; ask and save it if absent.
3. Classify each scoped file and pick the right strategy:
   - **logic** (utils, hooks, services, domain logic) → unit test (inputs → outputs, edge cases, errors).
   - **cli** → integration test invoking the command.
   - **ui/component** → component test + accessibility.
4. Check the chosen tool is installed (JS/TS: `node_modules/<pkg>` or `package.json` devDependencies).
5. Write tests covering happy path, edge cases, error states, accessibility.

## Report

```
## /test complete

- Framework: <vitest | ...>
- Files tested: <list>
- Strategy per file: <unit | integration | component>
```
