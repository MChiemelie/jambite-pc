# PC Activation — Full Reference

Status: **implemented** (2026-11-13). Source of truth for the PC activation feature.

## 1. Roles

| Surface | Role |
| --- | --- |
| `jambite.app` (web) | The only backend. Owns the `activations` table, HMAC code derivation, verify route (Bearer JWT). |
| `activate.jambite.app` | UX only. Buy tokens, generate codes, activate. No secrets. |
| `jambite-pc` (this app) | Consumer. Shows the device Product ID, accepts a code, verifies it, unlocks practice. |

**The PC never generates or lists activation codes.** That is the activate host's job.

## 2. What activation gates

Activation gates **CBT practice only** — exactly like the mobile app.

- `pages/Practice.tsx` redirects to `/activate` when the device is not activated.
- Dashboard, History, Analytics, Leaderboard, Profile, Subjects stay available to every signed-in user.
- The app no longer blocks the whole session behind a lock screen (the old `LockScreen` was removed).

## 3. Flow

```
Install → Sign in → Tap Practice
   └─ not activated → /activate (intro → form)
        ├─ Copy Product ID
        ├─ Open https://activate.jambite.app → buy a token → generate code
        └─ Paste code → POST /api/activate/verify (Bearer JWT)
             ├─ valid → store locally → /practice
             └─ invalid / expired / wrong edition → inline error
```

## 4. Endpoints

| Endpoint | Auth | Used by PC |
| --- | --- | --- |
| `POST https://jambite.app/api/activate/verify` | **Bearer JWT** (`resolveBearerUserId`) | ✅ |
| `POST https://activate.jambite.app/api/activate/generate` | Better Auth **session cookie** | ❌ never |
| `GET https://activate.jambite.app/api/activate/list?userId=` | public | ❌ never |
| `GET https://activate.jambite.app/api/activate/config` | public | ❌ |

Verify request body: `{ productId, code, appVersion, buildNumber, majorVersion }`.
The server derives `majorVersion` from `appVersion` and ignores client-sent `majorVersion`/`buildNumber`.

Verify response:

```ts
{ valid: true, expiresAt }                     // success
{ valid: false }                              // bad code / unknown product
{ valid: false, requiresReactivation: true,
  reason }                                    // wrong edition or expired
```

## 5. Product ID

- Derived in Rust from the hardware ID: `machineid_rs` SHA256 → `XXXX-XXXX-XXXX-XXXX`.
- Stable per device across reinstalls (unlike a random UUID).
- Shown on the activation screen with a copy button; also used by the activation guide modal.
- `normalizeProductId()` re-formats any 16-char alphanumeric string to the hyphenated form before sending.

## 6. Local state

`activation_state` (single row, `id = 1`), owned by `src/libraries/sqlite.ts`, read/written by `src/services/local-data.ts`:

| column | meaning |
| --- | --- |
| `productId` | this device's Product ID |
| `activationCode` | the code that unlocked the device |
| `activatedAt` | ISO timestamp of the unlock |
| `isActivated` | 0/1 |
| `expiresAt` | server-returned expiry (1 year) |
| `appVersion` / `buildNumber` / `majorVersion` | edition the device is activated for |

`checkActivationStatus()` mirrors the server: it returns false when the stored major version is older than the running app, or when `expiresAt` has passed. The server still has the final say on every verify.

## 7. Expiry & editions

- One activation = one device = one year.
- A new **major** edition (`2026` → `2027`) requires a new code; the server returns `requiresReactivation` with a reason.
- An expired activation is marked expired server-side and returns `requiresReactivation`.
- `get_app_version()` returns `majorVersion` from `CARGO_PKG_VERSION`, floored to 2026.

## 8. UI (mobile parity)

`src/pages/Activation.tsx` — intro screen (key badge, edition title, **How To** + **Activate App**) and form screen (Product ID + copy, guide link, code input + **Paste**, unlock button, email-verification gate, WhatsApp float).

`src/components/jambite/activation-guide-modal.tsx` — 4 steps (copy Product ID → visit portal → get 16-char code → enter code), offline/agents notice, WhatsApp support. Ported from the mobile app.

Copy rules: one token = one device; never mention practice plans/trials as unlocking the app; never say activation is "once".

## 9. Error handling

| Case | Message |
| --- | --- |
| Bad code / unknown product | "This activation code is not valid for this Product ID or the {year} Edition." |
| Wrong edition / expired | server `reason` |
| Network | "Could not reach the activation server. Check your internet connection and try again." |
| Product ID unreadable | "This device's Product ID is unavailable. Please restart the app and try again." |
| Email not verified | "Please verify your email address before activating…" |

## 10. Deliberately removed

- `pages/Activation.tsx` **agent dashboard** (generate/list) — orphaned, and `generate` needs a session cookie the PC does not hold. Route `/activate` now serves the activation screen.
- `components/forms/lock-screen.tsx` — replaced by the in-app activation screen.
- `web-api.ts` `generateActivationCode` / `getUserActivations` — not consumer operations.
