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
- [x] **Google OAuth**: Replaced the old expo-proxy / `jambite://callback` flow with an RFC 8252 loopback PKCE flow (`start_google_oauth` → system browser → `google_oauth_outcome` → `signIn.social({ idToken })`). There is no `launch_oauth_flow` Appwrite command and no deep-link/single-instance plugin in this repo.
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
- [x] Added the `secure_store` table through the TypeScript schema owner (`src/libraries/sqlite.ts`). There is no `src-tauri/migrations/1.sql` and no TS migration 21 — this repo has no Rust SQLx migration directory.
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
      (`subject`, `gender`, `activation_status`), `birthday` as `date`,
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

- Google sign-in needs a Tauri browser/deep-link flow + a trusted callback origin on the web app. **Superseded by Feature 3:** loopback PKCE needs neither a deep link nor a trusted PC origin.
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

---

## Feature 3 — Authentication parity & security refactor (2026-11-27)

### Issue Description

The PC auth docs still described the retired Better Auth expo authorization proxy and a
`jambite://callback` deep link, and called sign-in "password only, never OTP". The approved
implementation is an RFC 8252 loopback PKCE Google flow, password sign-in with email-OTP
verification, OS-backed secret storage, and a hardened Rust auth proxy. This section records
the approved design and the exact audit-section-4 corrections. Detailed reference:
`docs/specs/auth.md`.

### Decisions (approved)

- [x] **A1–A6 desktop adaptations**: Enter submits, explicit tab order / `:focus-visible`,
      window min-size with centered max-width, static hero (no mobile keyboard handling),
      native system browser for Google. Everything else stays mobile-identical.
- [x] **No guest access**: sign-in is email + password; unverified sign-in and sign-up require
      email OTP; Google is a third path using loopback PKCE. No "email OTP or Google only" and
      no "password only, never OTP" claim.
- [x] **Storage**: Windows DPAPI (`CryptProtectData` / `CryptUnprotectData`) encrypts the
      `secure_store` values and the persisted cookie jar; fail-closed on unprotect failure;
      no plaintext / `localStorage` fallback.
- [x] **Transport**: harden `auth_fetch` with a strict origin/host allowlist and a canonical
      `Origin` derived from `BETTER_AUTH_URL`; no arbitrary-origin cookie relay.
- [x] **Google**: RFC 8252 loopback PKCE with per-flow ids and explicit cancel; public Desktop
      client (`VITE_GOOGLE_CLIENT_ID`), no `client_secret`, no nonce, no Web secret endpoint.
- [x] **No account enumeration** and mobile-canonical OTP error copy.
- [x] **Feature-2 contract**: sign-out calls `resetSyncState()` after clearing cookies/JWT so a
      stale in-flight sync cannot write.

### Execution

- [x] Auth shell collapsed to a single centered column (`src/components/jambite/auth.tsx`
      `AuthLayout`), matching mobile's `AuthFormLayout`; old two-panel photo shell removed.
- [x] Sign-in/sign-up/forgot-password/OTP flows reconciled with mobile; unverified password
      sign-in shows the OTP step; sign-up always verifies; error strings are generic.
- [x] Rust `secure_store` values and cookie jar encrypted with DPAPI and persisted across
      restarts; decryption failure clears state and requires a fresh sign-in.
- [x] `auth_fetch` allowlists the configured `BETTER_AUTH_URL` origin/host and strips
      webview-supplied hop-by-hop headers before attaching the cookie jar.
- [x] Loopback Google flow: PKCE S256 + state, random `127.0.0.1` port, system browser,
      per-flow outcome map and cancel command, `signIn.social({ idToken })` with no redirect.
- [x] Capabilities confirmed as `core:default` + scoped `sql:allow-load` / `sql:allow-execute`
      / `sql:allow-select`; no new capability needed for auth.
- [x] Build config no longer exports `.env` values into Rust (`build.rs` only calls
      `tauri_build::build()`); Vite exposes only `VITE_*`; no `GOOGLE_CLIENT_SECRET` in this repo.
- [x] Docs: the audit's section-4 corrections are recorded below; the full reference is
      `docs/specs/auth.md`.

### Auth architecture (approved implementation)

- **UI**: one centered auth column on every route, with mobile's hero/card/typography tokens.
- **Storage**: DPAPI-encrypted JWT/auth-meta and cookie jar in Rust `secure_store`, persisted
  across restarts, fail-closed.
- **Transport**: webview → `invoke("auth_fetch", …)` → Rust `reqwest` with no redirects,
  canonical `Origin`, strict origin/host allowlist, cookie jar parsed from `Set-Cookie`.
- **Google**: loopback PKCE, per-flow id + cancel, no secret/nonce/deep link, Desktop client id
  from `VITE_GOOGLE_CLIENT_ID` only.
- **No-enumeration**: generic strings for sign-in, sign-up, forgot-password, resend and Google
  failure; no existence leaks.
- **OTP parity**: 6 digits / 300 s / 3 attempts; wrong / expired / too-many-attempts map to
  mobile's canonical strings; PC keeps its numeric input and explicit Resend action.
- **Sign-out / feature-2 sync reset**: `signOutUser()` → `clear_auth_cookies()` →
  `clearAuthMeta()` → `resetSyncState()` (epoch bump, watermark cleared,
  `lastSyncedUserId = null`) → clear auth UI state. Local rows and `activation_state` stay;
  stale epochs cannot write.

### Audit section 4 — exact AGENTS.md fixes (pending write consent)

The root `AGENTS.md` is protected by a write guard in this environment, so the edits are
recorded here verbatim for the owning agent to apply:

1. `AGENTS.md:71` — "email OTP + Google" → "email + password sign-in, email OTP verification,
   Google loopback PKCE"; hardened `auth_fetch`, DPAPI-encrypted persisted cookie jar.
2. `AGENTS.md:84` — secrets: JWT/auth meta **and cookie jar** encrypted with Windows DPAPI,
   persisted, fail-closed; no `GOOGLE_CLIENT_SECRET` in the repo.
3. `AGENTS.md:85` — transport: canonical `Origin` from `BETTER_AUTH_URL` plus a strict
   origin/host allowlist (not a hardcoded production `Origin`).
4. `AGENTS.md:86,120,124,135` — replace expo proxy / `jambite://callback` / deep-link
   trustedOrigins / Expo reference with the RFC 8252 loopback PKCE flow and the Web
   `GOOGLE_DESKTOP_CLIENT_ID` requirement; remove stale deep-link and Store doc links.
5. `AGENTS.md:117` — add password sign-in to the auth stack description.
6. `AGENTS.md:120` — "password only and never shows the OTP step" → password sign-in with an
   OTP step for unverified accounts; sign-in never *starts* with OTP.
7. `AGENTS.md:139` — capabilities are `core:default` plus `sql:allow-load` (scoped),
   `sql:allow-execute`, `sql:allow-select` — not "only SQL permissions".
8. `AGENTS.md:146` — never add a server secret / export `.env` secrets into the build; no
   `GOOGLE_CLIENT_SECRET`.
9. `AGENTS.md:150` — "Email OTP or Google only" → "Sign-in is email + password; unverified
   sign-in and sign-up require email OTP; Google sign-in uses loopback PKCE."
10. `tracker.md:41,55` — fixed above: no `launch_oauth_flow` Appwrite command, no
    `src-tauri/migrations/1.sql` / TS migration 21.

### Google OAuth research

- **Google's official native-app doc** (<https://developers.google.com/identity/protocols/oauth2/native-app>)
  marks `client_secret` **OPTIONAL** in the token request for installed apps and requires PKCE.
  Desktop clients are public clients, so PC omitting the secret is correct and **NO Web endpoint
  is needed — this is NOT a blocker**.
- **Better Auth 1.7.14** `verifyProviderIdToken` uses jose `jwtVerify` with required claims
  `iss` / `sub` / `aud` / `exp` / `iat`, 30-second clock tolerance, trusted algorithms and an
  optional `nonce`. An array `clientId` expands the accepted audiences; the **first entry** is
  used for authorization-code flows.
- PC does not pass a `nonce`, because its loopback flow does not request one.
- PC must use **only `VITE_GOOGLE_CLIENT_ID`** as the Desktop client id; no build-env fallback
  and no client secret.

### Web contract PC depends on

- `/api/auth/[...all]` — Better Auth with email OTP, JWT and social providers (all traffic via
  the Rust `auth_fetch` cookie jar).
- Google Desktop client id accepted via `GOOGLE_DESKTOP_CLIENT_ID`.
- JWKS at `/api/auth/jwks`; Bearer JWT for `/api/sync/*`, `/api/user/*`, `/api/activate/verify`.
- No native profile-creation endpoint: `createProfile` exists only in Web session flows.
- `trustedOrigins` contains `jambite://` for mobile, but the new loopback flow does not need it.

### Approval-gated Web changes (proposals only)

Not implemented here; Web-repo approval required:

1. `createProfile` PK-rewrite fix (stop setting `id = EXCLUDED.id`; select by email, assert the
   id, return `null` on error, add an email-collision regression test).
2. Bearer-authenticated profile-creation endpoint for native-only users.
3. Enumeration hardening on Web auth responses (mask outcomes, uniform timing).
4. Explicit OTP rate limits / hashed `storeOTP` instead of the plaintext default.
5. Add `activate.jambite.app` to `trustedOrigins` (Web `AGENTS.md:217` correction).
6. Web `AGENTS.md:338` correction: FKs target `users.id` with `onUpdate: 'cascade'`, not
   `users.authUserId`.

### Verification

Exact cleanup commands — all must exit 0:

```sh
pnpm check
pnpm knip
pnpm test
pnpm build
cargo check
```

Live sign-in/OTP/Google smoke tests are deferred until the database is available again
(2026-12-01 00:00 UTC).

## Feature 4 — Payments removed from PC

- [x] Decision: PC has no payments; purchases happen on `jambite.app` and `activate.jambite.app`.
- [x] Removed the `payments` table, `payment_type` enum, payment user columns and relations from `src/libraries/schema.ts`; regenerated `db/migrations` from that schema.
- [x] Removed payment fields from `src/types/user.ts`, `src/services/user.ts`, `src/services/local-data.ts` and `src/libraries/sqlite.ts` (including the now-unused local `trials` column).
- [x] Removed the payment-only SVG asset, the payment phrase in the account-delete confirmation and the `frame-src` CSP entry (no iframe consumer).
- [x] Updated `AGENTS.md`, `docs/specs/auth.md`, this tracker and payment-specific test fixtures.
- Deferred to feature 6: activation guide/modal payment wording and `docs/specs/activation.md` (see the feature 4 report).

## Feature 5 — Practice, submission, access state, assets, efficiency

- [x] D1: Rust `execute_transaction` command + real-SQLite commit/rollback tests (18/18 `cargo test --lib` passing). Feature 1 migration and the practice bundle use it. TS migration tests use a single-connection mock; Rust tests are the atomicity proof.
- [x] D2: `calculateScores` / `calculateTotalScore` exported and tested; one-batch practice save; single `loading` in-flight guard; store error surfaced in the submit dialog.
- [x] D3: deadline-ref timer with local display tick; event-driven persistence; sidebar no longer wipes a session; resume banner and discard-first behavior wired through the practice store.
- [x] D4: A–D with typing guard, ←/→ navigation, `N` double-binding removed, inert `R` removed, real buttons and a non-empty calculator dialog title.
- [x] D5: single access-state module and hook, one listener pair at app root, mobile AI copy, always-enabled AI button, reconnect JWT re-check and mobile session-lost copy.
- [x] D6: one `evaluatePracticeGate()` / `usePracticeGate()` funnel; failed `storeActivation()` never opens the gate; no policy change.
- [x] D7/D8: question bank byte-identical to mobile; fail-fast loading with Retry; 212 duplicate image files removed; `public/` reduced from 519 / 33,667,755 B to 241 / 19,177,811 B; static Outfit weights; manifest extended with SHA-256 rows.
- [x] D9: math markup measured only (96 MathML `section` records, 3 in-text solution images, 369 bank image fields); no renderer change. Close-out added a namespace test proving React emits real MathML DOM nodes (`namespaceURI = http://www.w3.org/1998/Math/MathML`) for all 100 `<math>` nodes; PC relies on native MathML Core in the WebView, so the earlier "no typesetting" claim was wrong.
- [x] Final full gates: `pnpm check` (0 errors), `pnpm knip` (0 unused), `pnpm test` (18 files / 133 tests), `pnpm build` (exit 0), `cargo check` (exit 0). `cargo test --lib` 19/19.
- Safest defaults taken: discard-first confirmation reuses `You have an unfinished practice.` with `Resume` / `Discard`; no capability entry for the app-defined Rust command (Tauri capabilities govern plugins/core); font licence files and ambiguous logo files retained despite no literal reference.
- Follow-up decisions closed: added `@testing-library/react` + `@testing-library/dom` as local devDependencies and removed the sibling-workspace test bridge; connectivity stays `navigator.onLine` only; no MathML renderer; no per-practice play/pause UI or audio.

## Feature 5 close-out (D10–D12 and loose ends)

- [x] D10: Practice route lazy-loaded; recharts removed from global modulepreload and reachable only through the already-lazy Analytics route; `useCurrentQuestionData()` extracted; redundant memoization removed where React Compiler makes it unnecessary (two callbacks kept where hook deps require stability). Main chunk 858.91 kB / 270.79 kB gzip → 782.27 kB / 248.17 kB gzip; Practice chunk 62.84 kB / 19.80 kB; recharts 434.82 kB → lazy Analytics chunk 459.08 kB.
- [x] D11: legacy `components/forms/subjects.tsx` consolidated into `pages/Subjects.tsx` as a named `SelectSubjects` export used by Dashboard; legacy form files deleted.
- [x] D12: external `questions.aloc.com.ng` report post and its UI entry removed; `git grep -n 'aloc.com.ng' -- src` is empty. Other hosts: chat.whatsapp.com, accounts.google.com/oauth2.googleapis.com via the system browser/Rust OAuth flow, www.merriam-webster.com RSS, activate.jambite.app portal, jambite.app pages via window.open, and a 127.0.0.1 loopback OAuth receiver.
- [x] Icons: wifi.png in the questions error state, ribbon.png in the submit-success summary (replacing submitted.svg, now deleted), computer.png in the existing header keyboard-icon slot; no new UI.
- [x] Timer: hidden/minimized no longer pauses; visibility hidden only stamps remaining seconds; stop persists only on pagehide, Tauri close and unmount. Six fake-timer cases updated.
- [x] Transactions: `pool.begin_with("BEGIN IMMEDIATE")`; new contention test where a second writer holds the lock briefly and the batch still commits inside the 5 s busy timeout. 19 Rust tests pass.
- [x] Manifest moved to `docs/parity/asset-manifest.md`; stale reference in `docs/parity/auth/implementation-report.md` fixed.
- [x] Post-1-Dec live checklist written to `E:/jambite/mds/feature-05-practice-pc-implementation.md` §5.

