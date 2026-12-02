# PC Jambite — Agent Instructions

## Role

Production engineering assistant for the Jambite PC desktop app (Tauri v2 + React).

## How this repo is organized for agents

Two things live side by side, and they are deliberately kept **separate**:

1. **`AGENTS.md` (this file)** — the _project context_. It describes how _this_ project actually works: its stack, commands, conventions, architecture, and rules. It is project-specific and lives at the repo root. It is written by `/audit` and kept current by `/sync`.

2. **Skills (`.agents/skills/`)** — reusable, portable _capabilities_. Each skill is one folder containing a `SKILL.md` (YAML frontmatter with `name` + `description`, then a lean body) plus optional `rules/`, `references/`, `scripts/`, or `assets/`. Skills are agent-agnostic and encode _how to do a kind of work_, not _what this project is_.

The rule of thumb: **context lives in `AGENTS.md`; procedure lives in skills.** A skill never hardcodes this project's stack; it reads `AGENTS.md` for that.

### Skills in this repo

**Workflow skills** (one per phase of a change — run only the ones a change needs, in any order):

| Skill       | What it does                                                                                        |
| ----------- | --------------------------------------------------------------------------------------------------- |
| `scope`     | Turns an idea into a living, coarse plan (`docs/scope/`) and keeps it current.                      |
| `audit`     | Writes/updates the `AGENTS.md` context files every other skill reads.                               |
| `architect` | Runs a deep design conversation and writes the decision as a build spec (`docs/specs/`).            |
| `develop`   | Builds a feature, UI or backend, from its spec; gates to `/architect` if a decision is owed.        |
| `check`     | Confirms a change before merge — `verify` (run the real app) or `review` (fresh-model code review). |
| `test`      | Writes a test suite for the code just changed.                                                      |
| `document`  | Writes PR text, changelog, release note, or postmortem from the real diff.                          |
| `sync`      | Keeps `AGENTS.md`, the scope, and spec statuses current after a change.                             |
| `debug`     | Finds and fixes a bug's root cause, then hands a regression test to `/test`.                        |

The feature loop is: `/architect → /develop → /check verify → /test → /check review → /document → /sync`. Run `/debug` anytime something breaks.

**Reference skills** (domain rules, not workflow phases — consult when relevant):

- `vercel-composition-patterns` — React composition patterns (compound components, explicit variants, avoiding boolean-prop proliferation).
- `vercel-react-best-practices` — React 19 and client-side performance optimization rules.
- `web-design-guidelines` — Web Interface Guidelines compliance review.

## Workflow

Always run **architect → code → review** loops. For errors, use **debug**.

- Plan a change with `scope` (coarse plan) and `architect` (build spec) before coding.
- Build with `develop`.
- Verify with `check verify`, then `test`.
- Review with `check review` before a PR.
- Write up with `document`.
- Reconcile `AGENTS.md`/scope/specs with `sync` as the last step.
- Track decisions in `tracker.md`.

## Commands

- **Vite Dev (Browser)**: `pnpm dev` or `pnpm dev:web`
- **Tauri Dev (Desktop)**: `pnpm tauri dev`
- **Build (Web assets)**: `pnpm build` (`tsc -b && vite build`)
- **Build (Desktop app)**: `pnpm tauri build`
- **Lint**: `pnpm lint` (`oxlint`)
- **Format**: `pnpm format` (`oxfmt --write .`)
- **Check (Lint + Format check)**: `pnpm check` (`pnpm lint && pnpm fmt:check`)
- **Oxc aliases (sibling parity)**: `pnpm fmt`, `pnpm fmt:check`, `pnpm fmt:write`, `pnpm lint:fix`, `pnpm oxc:ci`, `pnpm oxc:fix`
- **Test**: `pnpm test` (`vitest run`, threads pool — the default forks pool times out on Windows)
- **Test Watch**: `pnpm test:watch` (`vitest`)
- **Knip (Unused dependencies/exports)**: `pnpm knip`

## Tech Stack

- **Framework**: Tauri v2 + React 19 + TypeScript + Vite
- **Styling**: Tailwind CSS v4 + shadcn/ui (New York) + Base UI React
- **Backend**: Web API (`https://jambite.app`) + SQLite (local via `@tauri-apps/plugin-sql`)
- **Auth**: Better Auth (email OTP + Google) via `better-auth/react` (JWT + email-OTP client plugins). All Better Auth traffic is routed through the Rust `auth_fetch` proxy, which keeps the signed session cookie jar and presents the backend's trusted origin.
- **State**: Zustand (persisted) + SWR
- **Routing**: React Router v7 (HashRouter)
- **Linting & Formatting**: Oxc — `oxlint` (`.oxlintrc.json`) + `oxfmt` (`.oxfmtrc.json`, `.oxfmtignore`), matching the sibling apps
- **Testing**: Vitest + Testing Library + JSDOM
- **Package Manager**: pnpm

## Architecture

- **Local-first**: SQLite is the source of truth on the device. Every remote operation goes through the web API with a Bearer JWT.
- **No direct Neon access**: the PC app never holds a Neon connection string. Own-row reads go through `/api/user/profile`; practice sync goes through `/api/sync/*`.
- **Sync**: pull (`/api/sync/pull`) then push (`/api/sync/push`) in one run; practices/performances carry a `synced` flag. Pull uses a server-time watermark with a 1s overlap; the in-flight guard queues one trailing run; identity/account-delete events cancel a running sync.
- **Activation**: gates **CBT practice only** (mobile parity) — the Practice page redirects to `/activate` when this device isn't activated. The local `activation_state` row is the source of truth; `evaluatePracticeGate()` applies mobile's `isActivationRecordActive()` rule. Verification calls `https://jambite.app/api/activate/verify` with a Bearer JWT. Codes are generated on the activate host (`https://activate.jambite.app`), never in this app.
- **Secrets**: the Better Auth JWT + auth meta live in the Rust `secure_store` table; nothing confidential is bundled. The Google Desktop client secret is a public installed-app credential (Google ships it in desktop apps), compiled into Rust only — never exposed to webview JS.
- **Auth transport**: the webview origin is not a trusted Better Auth origin and browsers hide `Set-Cookie` from JS, so `authClient` uses a `customFetchImpl` that calls the Rust `auth_fetch` command. Rust holds the cookie jar and sends `Origin: https://jambite.app`.
- **Google sign-in**: RFC 8252 loopback PKCE — the system browser opens Google's authorization endpoint and redirects to `http://127.0.0.1:<random port>`; Rust exchanges the code and TypeScript calls `signIn.social({ idToken })` through the `auth_fetch` cookie jar. No expo proxy, deep-link or single-instance plugin. Google's token endpoint requires the Desktop client's public `client_secret` (from `GOOGLE_DESKTOP_CLIENT_SECRET`, compiled into Rust by `src-tauri/build.rs`); it is not a server secret. The web app's `GOOGLE_DESKTOP_CLIENT_ID` must be the same Desktop client ID. See `tracker.md` Feature 3 and `mds/oauth-security-review-pc-2026-12-02.md`.
- **Schema ownership**: TypeScript (`src/libraries/sqlite.ts`) is the single source of truth for the local schema and mirrors mobile's `libraries/database.ts` exactly. Rust only touches the PC-only `secure_store` table; the TS schema no longer declares it.
- **Local schema versioning**: `sqlite.ts` sets `PRAGMA user_version = 1` after a transactional, in-place rebuild of legacy tables. Before the first write it calls the Rust `backup_database` command (`jambite.db.bak` in the app config dir); any failure rolls back and calls `restore_database_backup`. All rows, including unsynced ones, are copied. Legacy PC-only user columns are folded into the `data` JSON; `created_at` becomes `createdAt`.
- **Local data access**: explicit column lists, no `SELECT *`; batch inserts (`$1..$n`) and `UPDATE … WHERE id IN (…)` with a 900-bind chunk cap; `Map` joins for per-practice performances. Real-SQLite tests use Node's built-in `node:sqlite` (no new dependency).

### Sync module (`src/services/sync.ts`)

- One module owns sync. `syncData()` pulls once, then pushes each unsynced practice with its performances, then orphan performances with a full skeleton practice, then streaks, then an unsynced profile. `mark*Synced` are user-scoped.
- Watermark: the `since` value comes from the server's own `updatedAt` (max value minus 1s overlap), never from the client clock. It is written only after hydration succeeds. An empty pull leaves it unchanged — no clock guess, and upserts make a small overlap harmless. Sign-out, user switch and account delete clear it.
- Guard: concurrent callers share one run; a trigger arriving mid-run sets one `pending` flag so exactly one trailing run starts when the current run settles. No `setInterval`.
- Triggers: `useRealtimeSubscription` owns boot, Tauri `getCurrentWindow().onFocusChanged()` (with `visibilitychange` only as a browser-dev fallback), and `online`/`offline` events. `helpers/practice.ts` triggers after practice. Auth-store and submit-button triggers were removed.
- Cancellation: `resetSyncState()` bumps the epoch and clears the watermark on sign-out/user switch; `deleteUserData()` bumps it too. Every phase checks the epoch; a stale run cannot write or mark rows.
- Failed practice bundles keep all their rows unsynced; their performances are not re-pushed as orphan skeletons. Only performances with no unsynced practice row use a skeleton.
- Conflicts: the server always upserts (`ON CONFLICT DO UPDATE`) and never returns `409`. Any non-2xx fails that bundle; three push attempts with 500/1000/1500 ms backoff, no pull retry, no new UI.

## API consumers

| Consumer | Endpoint                                | Auth                               |
| -------- | --------------------------------------- | ---------------------------------- |
| PC       | `/api/sync/pull`, `/api/sync/push`      | Bearer JWT                         |
| PC       | `/api/user/profile`, `/api/user/update` | Bearer JWT                         |
| PC       | `/api/leaderboard`                      | public                             |
| PC       | `/api/ai`                               | Bearer JWT + `X-Device-Product-Id` |
| PC       | `/api/account/delete`                   | Bearer JWT                         |
| PC       | `/api/activate/verify`                  | Bearer JWT                         |
| PC       | `https://activate.jambite.app`          | portal link only (no API calls)    |

Bearer JWTs come from `authClient.token()` (Better Auth JWT plugin) and are verified by the web app against `/api/auth/jwks`.

## Auth

Self-hosted Better Auth on the Web app. This repo is a **client only** — no `betterAuth()` instance, secrets or Drizzle adapter. The client is `createAuthClient` from `better-auth/react` (`src/libraries/auth.ts`) with `emailOTPClient()` and `jwtClient()`, `baseURL` = `https://jambite.app`.

- **Transport**: the Tauri webview origin is not a trusted Better Auth origin and the browser hides `Set-Cookie` from JS, so `authClient` uses a `customFetchImpl` that calls the Rust `auth_fetch` command. Rust holds the signed session cookie jar and sends `Origin: https://jambite.app`. The Bearer token for web API calls comes from `authClient.token()` (JWT plugin) and is persisted in the Rust `secure_store` table.
- **Flow**: sign-up creates the account with full name, email and password, then verifies the email with an OTP (Mobile parity). Sign-in is password only and never shows the OTP step. Forgot password is email OTP, then a new password. Google sign-in opens the system browser through the Better Auth expo authorization proxy and returns through the `jambite://callback` deep link.
- **Session state**: Zustand (`stores/auth.ts`, composed by `stores/user.ts`) — the webview has no persistent Better Auth store, so it holds the user, the OTP challenge email and the loading flag. `App.tsx` is the single route gate: `checkSession()` on boot, then routes by `user`.
- **No account enumeration**: no message or screen may reveal whether an email is registered.
- **Env vars**: `VITE_BETTER_AUTH_URL` (defaults to `VITE_APP_URL` = `https://jambite.app`), `VITE_APP_URL`.
- **Web-side requirements**: `jambite://` and `jambite://*` must stay in the server's `trustedOrigins` (already present); the deep-link scheme must be registered in `tauri.conf.json`.

### Official references

- **Better Auth**
  - Client: https://www.better-auth.com/docs/concepts/client
  - Bearer: https://www.better-auth.com/docs/plugins/bearer
  - JWT: https://www.better-auth.com/docs/plugins/jwt
  - Email OTP: https://www.better-auth.com/docs/plugins/email-otp
  - Google: https://www.better-auth.com/docs/authentication/google
  - OAuth concepts and redirects: https://www.better-auth.com/docs/concepts/oauth
  - Expo (authorization proxy behind the desktop Google flow): https://www.better-auth.com/docs/integrations/expo
  - Options (`baseURL`, `trustedOrigins`): https://www.better-auth.com/docs/reference/options
- **Tauri**
  - SQL plugin: https://v2.tauri.app/plugin/sql/ — `$1` binds; Rust migrations are registered with `add_migrations`, but this app keeps schema ownership in TS.
  - Capabilities: https://v2.tauri.app/security/capabilities/ — only `sql:allow-load` (scoped to `sqlite:jambite.db`), `sql:allow-execute` and `sql:allow-select` are granted.
  - SQLite: https://sqlite.org/docs.html — ALTER TABLE limitations, `user_version`, WAL.
  - Deep linking: https://v2.tauri.app/plugin/deep-linking
  - Store: https://v2.tauri.app/plugin/store

## Critical Rules

- The web app is the only backend. Never add a Neon connection string, Appwrite config, or server secret to this repo.
- Local schema is owned by the TypeScript layer (`src/libraries/sqlite.ts`). Rust only touches `secure_store`.
- Remote schema is owned by the web app; PC keeps no local mirror. Remote payload types live in `src/types/` and all remote data goes through the Web API.
- Hardware-based device ID via `machineid_rs` for activation.
- No guest access. Email OTP or Google only.
- **Activation**: gates CBT practice only, never the whole app. Verify against `jambite.app/api/activate/verify` with the signed-in user's Bearer JWT. This app never generates or lists codes — that lives on the activate host. One code = one device; a major-version bump requires re-activation; activations expire after one year. The stored row is the entitlement; no receipt, clock guard or device check exists.
- **Activation product ID**: hardware-derived (`machineid_rs` SHA256 over `SystemID` → `XXXX-XXXX-XXXX-XXXX`), stable per device; derivation must not change. On Windows `SystemID` is the registry `MachineGuid` read with `winreg`, not `wmic`. `get_app_version()` returns `version`/`majorVersion` from `CARGO_PKG_VERSION`; a failure propagates and fails the gate closed. No 2026/`1.0.0` fallback.
- No `setInterval` polling for sync.

## Project Structure

```
src/
  pages/         → Route pages (Dashboard, Practice, History, Analytics, etc.)
  components/    → practice/, analytics/, leaderboard/, shadcn/, forms/, custom/, dashboard/, jambite/
  services/      → user, oauth, sync, local-data, activation, leaderboard, practice, analytics, questions, words, app-update, privacy-consent
  helpers/       → Pure logic (gate, activation-copy, practice, streak, streak-calc, analytics, avatar, auth-error)
  stores/        → Zustand stores (practice, auth, user, activation)
  providers/     → React providers (theme, ai)
  libraries/     → auth, auth-meta, config, env, web-api, sqlite, secure-store
  types/         → TypeScript definitions

src-tauri/
  src/           → Rust commands (device id, app version, secure storage, auth_fetch cookie jar, open_url, rss, reset)
```

## AI

- Calls `jambite.app/api/ai` with a Bearer JWT + `X-Device-Product-Id` header.
- JSON response (not SSE).
- Practice AI review button available per question.

## Payments

PC has no payments. All purchases happen in the web app (`jambite.app`) and on the activation site (`activate.jambite.app`).

## Allowed (no approval)

UI fixes, store changes, service logic, helper functions, tests

## Requires approval

New dependencies, auth flow, activation logic, sync logic, schema changes

## Performance Guardrails

- **No `setInterval` polling** for sync.
- **Eliminate double-pull** in sync: pull once before push.
- **No direct Neon access** — all remote data through the web API.
- **Batched writes**: group writes into one multi-row `INSERT` or `UPDATE … IN (…)`; never one statement per row. Chunk at 900 bind variables.
- **Select only what you need** from local queries.
- Local activation validity is computed only in `evaluatePracticeGate()` via `helpers/gate.ts` (mobile parity). No second policy.

## Feature 5 — Practice, atomic saves and access state

- **`execute_transaction` (Rust-owned)**: app-defined Tauri command in `src-tauri/src/lib.rs`, backed by `db_transaction.rs`. It runs an ordered array of `{ sql, params }` on ONE `SqlitePool` transaction started with `pool.begin_with("BEGIN IMMEDIATE")`, commits on success, rolls back on any failure. JSON binds accept null, bool, integer, float and string only. The pool sets a 5-second `busy_timeout` on both creation paths for WAL contention with the plugin pool. App-defined commands need no capability permission; capabilities cover plugins/core only. **The Rust tests in `db_transaction.rs` are the atomicity proof** (commit, mid-batch rollback, and a second connection's write lock waited out within the busy timeout); the `node:sqlite` TS tests use a single-connection mock of the same command and are not a connection-pool proof.
- Feature 1's migration and feature 5's practice bundle both use this command. A completed paper writes the practice row, all subject performances and the device-local streak/user row in ONE batch; sync stays fire-and-forget. Scoring (`calculateScores`, `calculateTotalScore`) is pure and tested. `loading` is the single in-flight guard for click, `Y` and time-up submissions.
- The practice gate is read through `evaluatePracticeGate()` and `usePracticeGate()` only. Gate policy is mobile's local record rule; no mid-session recheck.
- Connectivity lives in `services/access-state.ts` + `hooks/use-access-state.ts`: one `online | offline | unknown` state with one listener pair installed at app root. `navigator.onLine === false` is the only reliable offline signal; `true` and `unknown` are hints, treated as online. Connectivity NEVER gates local practice or any other feature; it only selects AI review copy.
- The exam timer holds a `Date.now()` deadline in a ref; the interval only repaints. Hiding/minimizing the window does NOT stop the clock — it only stamps remaining seconds for crash safety. The clock stops on page hide, Tauri close request or unmount (user leaves practice), where seconds are persisted. Tauri background throttling is unsupported on Windows, so the deadline is the source of truth; no per-second store writes.
- The question bank is byte-identical to mobile's `assets/data/questions.json`. Loading is fail-fast: one fetch, a visible error and Retry; no swallowed errors or 27 retries. `warmQuestionBank()` parses once when the setup page mounts.
- Unreferenced public assets and the duplicate question-image tree were removed; static Outfit weights replaced the variable font. See `docs/parity/asset-manifest.md` for SHA-256 rows.
- MathML in `section` fields is rendered natively: React emits real MathML DOM nodes with the MathML namespace, and the Chromium-based Tauri WebView implements MathML Core (MDN: Baseline widely available since January 2023). Do not add KaTeX/MathJax to PC; the namespace test is in `tests/components/mathml-rendering.test.tsx`.
- Practice is route-lazy and recharts is only reachable through the lazy Analytics route (do not reintroduce a manual `recharts` chunk that becomes a global preload). `useCurrentQuestionData()` is the single selector hook for the current paper. React Compiler is on; only keep manual memoization when a hook dependency array requires a stable callback.
- Subject setup lives in `pages/Subjects.tsx` (named `SelectSubjects` export used by Dashboard). There is no external question-report endpoint: all remote traffic goes through the Web API; other hosts are OAuth system-browser flows, the WhatsApp community link, the Merriam-Webster RSS feed, the activation portal link and a loopback OAuth receiver.

## Activation — mobile parity

- `evaluatePracticeGate()` is the ONLY local policy. It reads the single `getAppVersion()` and the stored `activation_state` row, then applies `isActivationRecordActive()` from `src/helpers/gate.ts` (the same rule as mobile): active only when `isActivated` is set, the stored `majorVersion` is not older, and `expiresAt` has not passed. Reasons: `ok`, `inactive`, `expired`, `error`. No receipt, clock high-water mark, stored-vs-live Product ID check, or extra gate reasons.
- `getActivationState()` mirrors mobile: expire a no-longer-valid row on read and create the initial row on first launch. `activation_state` is the entitlement, not a UI mirror.
- Verification POSTs `{ productId, code, appVersion, majorVersion }` to `/api/activate/verify` with the signed-in user's Bearer JWT. `requiresReactivation` and an invalid response keep the server's `reason`; a valid response needs no receipt and stores `expiresAt`. 401/429/5xx keep their existing copy.
- No silent re-verification at boot, no refresh path, no zod receipt schema, no Ed25519 key registry, no `verify_activation_receipt` Rust command, no `jose`, no `Date` header reads. These were removed; do not reintroduce them.
- External links use `src/libraries/open-url.ts` (Tauri opener plugin with a scoped `opener:allow-open-url` for the portal, main-site privacy path and WhatsApp URL). `tests/libraries/opener-scope.test.ts` checks every opened URL against the scope globs. The Google OAuth `open_url` command is unchanged; `window.open` is gone.
- ProductId derivation is frozen: `machineid_rs` SHA-256 over `SystemID` only. Changing the component list would re-ID every paying student.
- See `docs/specs/activation.md` for the flow, state columns and copy table.

## Release and updates

- **One NSIS installer per tag.** No MSI. NSIS installs per user (`currentUser`), so no admin rights. `webviewInstallMode` is `downloadBootstrapper` (0 MB; WebView2 ships with Windows 10 1803+ and 11).
- `src-tauri/tauri.conf.json` owns the version. `package.json` and `src-tauri/Cargo.toml` must match it because `get_app_version()` reads `CARGO_PKG_VERSION`; the release workflow fails unless tag `v<version>` equals all three.
- CI (PRs and pushes to `main`, `windows-latest`) runs only `pnpm check`, `pnpm knip`, `pnpm test`, `pnpm build`, `cargo check`, `cargo test`. Release (tag push) uses `tauri-apps/tauri-action@v1` with `uploadUpdaterJson: true` and `updaterJsonPreferNsis: true`; it publishes the installer, `.sig` and `latest.json` to GitHub Releases.
- Public `VITE_*` values are passed from GitHub repository **variables**, not secrets: `VITE_APP_URL`, `VITE_BETTER_AUTH_URL`, `VITE_ACTIVATE_URL`, `VITE_GOOGLE_CLIENT_ID`. `src/libraries/env.ts` validates them once at startup; a missing or invalid value stops the app with one error screen. Updater signing uses the `TAURI_SIGNING_PRIVATE_KEY*` secrets. The release fails if any is missing or the pubkey placeholder remains.
- `services/app-update.ts` uses the official updater `check()` as the only version source — the `/api/version` fetch is removed. `helpers/version.ts` owns the major-version policy: a higher major is a new annual edition (show the annual modal, install nothing); a same-major update shows the small "Install and restart?" prompt. On Windows `downloadAndInstall()` exits the app and runs the installer, so no process plugin is needed.
- Repo is public `mchiemelie/jambite-pc`; `latest.json` is at `https://github.com/mchiemelie/jambite-pc/releases/latest/download/latest.json`. See `docs/specs/release.md` for WebView2 modes, hosting and code-signing options.