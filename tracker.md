# Project Progress & Decisions Tracker

## Agentic Setup — Skills & AGENTS.md Separation

### Issue Description

Adopt the JS Mastery "Engineering Workflow Skills" architecture (SKILLS @ 12:37, AGENTS.md @ 18:26) to align `jambite-pc` with sibling applications (`jambite-web`, `jambite-mobile`): separate the project context file (`AGENTS.md`) from portable, reusable skills (under `.agents/skills/`).

### Decisions

- [x] Migrated `agent.md` → `AGENTS.md` (canonical convention; context file at repo root).
- [x] Replaced stale 5-skill `.opencode/skills/` reference (architect/remember/review/recover/imprint) with the 9-skill workflow set.
- [x] Retained relevant React and Web reference skills (`vercel-composition-patterns`, `vercel-react-best-practices`, `web-design-guidelines`).
- [x] Pruned irrelevant mobile reference skill (`vercel-react-native-skills`) from the PC desktop repo.
- [x] Documented skills↔context separation in `AGENTS.md` ("context lives in AGENTS.md; procedure lives in skills").
- [x] Documented PC-specific development, desktop build, lint, format, and test commands in `AGENTS.md`.

### Execution

- [x] Created `AGENTS.md`: added "How this repo is organized for agents" section, workflow skills table, reference skills list, commands, and updated workflow loop.
- [x] Created 9 workflow skills under `.agents/skills/`, each a folder with `SKILL.md` (frontmatter `name` + `description` + `allowed-tools`, lean operational body):
  - `scope`, `audit`, `architect`, `develop`, `check` (verify/review), `test`, `document`, `sync`, `debug`.
- [x] Removed `vercel-react-native-skills` from `.agents/skills/`.
- [x] Deleted legacy `agent.md`.
- [x] Initialized `tracker.md` to track project progress and engineering decisions.

### Notes

- Workflow skills are faithful recreations of the `jsmastery-pro/skills` set (frontmatter verbatim; bodies condensed to key rules, ownership boundaries, and report formats).
- Reference skills (`vercel-composition-patterns`, `vercel-react-best-practices`, `web-design-guidelines`) remain active under `.agents/skills/`.

## Cross-Platform Unification & Security Upgrade

### Issue Description

Following an architectural audit across `jambite-web`, `jambite-mobile`, and `jambite-pc`, unify the PC desktop client with the mobile application's reference design system and behavioral baseline. Prioritize zero-guest enforcement, secure authentication (Google OAuth), user privacy compliance, account deletion, and bidirectional sync parity.

### Decisions

- [x] **Zero Guest Policy**: Completely eliminated all guest modes, guest fallbacks, and guest accounts, matching mobile's strict policy.
- [x] **Google OAuth**: Replaced the broken deep-link webview flow with a self-contained `launch_oauth_flow` Tauri command that uses Appwrite's OAuth2 redirect endpoint with a localhost TCP listener callback (matching the official Appwrite OAuth2 flow: `createOAuth2Token` → redirect → `createSession`).
- [x] **Privacy Consent**: Added a first-launch blocking privacy consent screen with versioned persistence (`version: 1`) disclosing profile, device identifier, performance analytics, and AI processing.
- [x] **Account Deletion**: Verified self-service deletion in `ProfilePage` Danger Zone triggering `deleteAccount()` API call and local SQLite wipe.
- [x] **Sync Conflict Upsert**: Upgraded 409 conflict handling in `services/sync.ts` to update remote rows before marking local rows synced.
- [x] **User Profile Cloud Push**: Pushed updated streak (`Math.max(local, remote)`), `lastPractice`, and user metadata to Appwrite `users` collection during sync.

### Execution

- [x] Cleaned up `src/stores/auth.ts`, `src/stores/user.ts`, `src/contexts/user.ts`, `src/App.tsx`, `src/components/forms/auth.tsx`, `src/components/sidebar/sidebar.tsx`, `src/pages/Dashboard.tsx`, `src/components/practice/buttons/links.tsx`, `src/components/practice/buttons/ai.tsx`, `src/providers/user.tsx`, `src/helpers/practice.ts`.
- [x] Created `src/services/privacy-consent.ts` and `src/components/custom/privacy-consent.tsx`.
- [x] Exported and fixed `loginWithGoogle` in `src/services/user.ts`.
- [x] Added 409 update and remote user profile push in `src/services/sync.ts`.
- [x] Created `src/libraries/secure-store.ts` (secure session abstraction with Tauri IPC + localStorage migration fallback).
- [x] Added `store_secure_secret`, `get_secure_secret`, `delete_secure_secret` Tauri commands in `src-tauri/src/lib.rs`.
- [x] Added `secure_store` table to `src-tauri/migrations/1.sql` and TS migration 21.
- [x] Replaced all 12 `localStorage.getItem/setItem("jambite_session_secret")` call sites across `src/stores/auth.ts`, `src/services/user.ts`, `src/providers/ai.tsx`, `src/App.tsx`.
- [x] Added practice duration pills and exam year selector to `src/pages/Subjects.tsx`.
- [x] Created adaptive question resolution in `src/services/questions.ts`.
- [x] Added AI offline guard in `src/providers/ai.tsx` and `src/components/practice/buttons/ai.tsx`.
- [x] Removed dead `questions.db` binary and simplified `initialize_questions_db` to no-op.
- [x] Created `src/components/jambite/annual-edition-update-modal.tsx`.
- [x] Created 8-tier streak system in `src/helpers/streak.ts` and `src/components/dashboard/streak.tsx`.
- [x] Dropped redundant `activation_state` table via TS migration 20.
- [x] Fixed Rust bugs: RFC-3339 date format, double-move of `opt`, added missing `machineid-rs` dependency.
- [x] Added `chrono` dependency to `Cargo.toml`.

### Final Verification (2026-09-19)

- [x] `cargo check` — 0 errors
- [x] `npx tsc -b` — 0 errors
- [x] `pnpm biome check --write` — 0 errors after auto-fix
- [x] `pnpm vitest run tests/services/activation.test.ts --pool=threads` — 3/3 passed
- [x] `pnpm build` (`tsc -b && vite build`) — built in 1m 5s

---

## PC Activation Verification Bug Fix

### Issue Description

Activation codes generated for PC devices from the web dashboard were failing verification on the PC desktop app.

### Root Cause & Decisions

- **Semantic Version Alignment**: `Cargo.toml`, `package.json`, and `tauri.conf.json` were set to `0.0.0` and `0.2.0`, causing `get_app_version()` to report `major_version: 0`. The backend was rejecting verification because activations are generated for the 2026 edition (`majorVersion: 2026`).
- **Version Floor**: Added fallback and lower-bound enforcement in `src-tauri/src/lib.rs` and `src/services/activation.ts` (`major_version >= 2026`).
- **Object Truthiness Bug**: In `lock-screen.tsx` and `stores/activation.ts`, `verifyActivationCode` returns `{ valid: boolean, reason?: string }`. Evaluated `result.valid` explicitly and surfaced `result.reason` in the error UI.
- **Product ID Normalization**: Added `normalizeProductId` ensuring consistent `XXXX-XXXX-XXXX-XXXX` formatting across IPC and web API.

### Verification

- `pnpm vitest run tests/services/activation.test.ts --pool=threads` — 6/6 passed
- `cargo check` in `src-tauri` — compiled `jambite v2026.1.0` with 0 errors
- `pnpm build` (`tsc -b && vite build`) — passed with 0 errors


---

## PC Data Layer — Neon/Appwrite → Web API (2026-11-13)

### Issue Description

The PC app was abandoned mid-migration: it held a Neon connection string, talked to Neon
directly (bypassing RLS), had no Bearer JWT, still ran the Appwrite OAuth flow in Rust, and
did not typecheck (`tsc -b` failed on a drizzle/neon mismatch). Rebuilt the data layer to
mirror the mobile app: local-first SQLite + web API for every remote operation.

### Decisions

- [x] **No direct Neon access.** All remote data goes through the web API with a Bearer JWT
      (`/api/sync/*`, `/api/user/profile`, `/api/user/update`, `/api/leaderboard`, `/api/ai`,
      `/api/account/delete`). The Neon connection string and all server secrets were removed
      from `.env`; only public `VITE_*` URLs remain.
- [x] **Better Auth JWT.** `libraries/auth.ts` uses `createAuthClient` with `jwtClient()` +
      `emailOTPClient()`; `authClient.token()` mints the JWT the web API verifies against
      `/api/auth/jwks`.
- [x] **Local schema owned by TypeScript.** `libraries/sqlite.ts` now creates the mobile-compatible
      schema (`users`, `practices`, `performances`, `activation_state`, `secure_store`) with
      idempotent `CREATE TABLE IF NOT EXISTS` + column ensures for older installs. Rust no longer
      runs DDL (only `secure_store`).
- [x] **Sync mirrors mobile.** `services/sync.ts` pulls then pushes with an in-flight guard,
      3-attempt bundle push, orphan-performance skeleton, streak recompute, and profile push.
- [x] **Activation via the activation host.** `services/activation.ts` verifies against
      `https://activate.jambite.app/api/activate/verify` (public + CORS), stores the gate in
      `activation_state`, and enforces major-version/expiry locally.
- [x] **Remote schema corrected.** `libraries/schema.ts` now matches the live Neon DB: enums
      (`subject`, `gender`, `payment_type`, `activation_status`), `birthday` as `date`,
      `transaction_id`, no `leaderboard` table.
- [x] **Rust trimmed.** Removed `launch_oauth_flow` (Appwrite), `get_secure_config`,
      `store_activation`, `check_activation_status`, `initialize_questions_db`, and the SQLx
      schema migrations. Kept device id, app version, secure store, RSS, reset.
- [x] **Dead code removed.** `libraries/neon.ts` (Appwrite shims), `libraries/drizzle.ts`,
      `config/neon.ts`, `providers/user.tsx`, `contexts/questions.ts`, leaderboard wrapper.
- [x] **Tests fixed.** Real module imports replace inlined copies; `pool: threads` in
      `vitest.config.ts` fixes Windows worker timeouts.

### Verification (2026-11-13)

- [x] `tsc -b` — 0 errors
- [x] `vite build` — built (3263 modules)
- [x] `vitest run` — 4 files, 27 tests passed
- [x] `cargo check` (src-tauri) — 0 errors
- [x] Local schema SQL executed against in-memory SQLite; old-install upgrade path verified
- [x] Live probes: `activate.jambite.app/api/activate/verify` (public, CORS), `/api/activate/config`

### Known follow-ups

- Google sign-in needs a Tauri browser/deep-link flow + a trusted callback origin on the web app.
- `/api/version` does not exist on the web app, so the annual-edition update check silently fails.
- The PC's agent activation dashboard (`/activate`) calls the activate host with a Bearer JWT;
  confirm whether that feature should stay in the consumer app.

---

## Feature 1 — Local database parity with mobile (2026-11-26)

### Decisions (approved)

- **M1**: in-place, versioned migration with a file backup before the first write and restore on failure.
  No unsynced rows are dropped.
- **M2**: strict parity with mobile. PC-only `users` columns are removed; `created_at` becomes `createdAt`;
  the `data` JSON column is kept.
- **M3**: activation logic unchanged. `activation_state` is schema-identical to mobile only; local
  expiry/`requiresReactivation` handling is deferred to feature 6.
- **M4**: `secure_store` stays as a Rust-owned PC-only exception. The duplicated TS DDL is removed.
- **M5**: only `src/libraries/schema.ts` was fixed; web and mobile repos were not touched.

### Execution

- [x] `src/libraries/sqlite.ts` is the single source of truth: mobile DDL, `user_version = 1`,
      transactional table rebuilds with row-copying, WAL + foreign_keys PRAGMAs, no `secure_store` DDL.
- [x] Rust commands `backup_database` / `restore_database_backup` copy `jambite.db.bak` in the app
      config dir; restored pool is reopened. Registered in `generate_handler!`.
- [x] `src/services/local-data.ts` uses explicit column lists, batched multi-row inserts, batched
      `UPDATE … IN (…)` (900 binds/chunk), transactional deletes, and `createdAt`.
- [x] Callers updated: `services/{practice,sync,analytics}.ts`, `helpers/practice.ts`.
- [x] `src/libraries/schema.ts`: PK defaults, web index names, SELECT-own policies, `$onUpdate`.
      `withRLS` and `DESC` index order are not representable in this repo's drizzle-orm 0.45.
- [x] Capabilities trimmed to `core:default` + scoped `sql:allow-load`, `sql:allow-execute`,
      `sql:allow-select`. Unused `tauri-plugin-fs`, `tauri-plugin-opener`, `tauri-plugin-os`
      and `tauri-plugin-shell` removed.
- [x] Deleted stale artifacts: 0-byte `src-tauri/jambite.db`, `questions.db`, `refactor.md`,
      `docs/specs/cross-platform-unification.md`.
- [x] Real-SQLite tests with Node's built-in `node:sqlite`: legacy→canonical upgrade with seeded rows
      (including unsynced), idempotent re-run, failure + restore, fresh DB, batched writes/chunking.
- [x] `AGENTS.md` updated with schema ownership, migration, verification and guardrails.

### Verification

- [x] `pnpm check` — 0 errors (14 pre-existing warnings, 3 infos).
- [x] `pnpm test` — 8 files, 53 tests passed (includes 10 real-SQLite migration/batch tests).
- [x] `pnpm knip` — 0 unused exports/dependencies.
- [x] `pnpm build` — `tsc -b && vite build` exit 0.
- [x] `cargo check` — 0 errors, 0 warnings after removing unused `tauri-plugin-shell`.

### Stale docs reported, not edited (M5)

- Web `AGENTS.md` still claims a `leaderboard` table, a separate `auth_user_id` column, a universal
  PK-default rule, and outdated `drizzle.config.ts` / `database/index.ts` snippets.
- Web `database/schema/relations.ts` comment claims `activations.userId` has no DB foreign key;
  migration `20261028205010` adds one.
