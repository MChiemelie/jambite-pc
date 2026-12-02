# Activation (PC ↔ mobile parity)

## Scope

Activation gates **CBT practice only**. The app is usable without it. Codes are created on `https://activate.jambite.app`; this app never creates or lists them.

The local `activation_state` row is the source of truth. There is no receipt, signature verification, clock guard or silent refresh on PC — the flow is the same as mobile's `services/activation.ts` + `helpers/gate.ts`.

## Local state

One SQLite row (`activation_state`, `id = 1`) is owned by `src/libraries/sqlite.ts` and accessed through `src/services/local-data.ts`:

| Column           | Meaning                                                        |
| ---------------- | -------------------------------------------------------------- |
| `productId`      | Hardware-derived ID (`XXXX-XXXX-XXXX-XXXX`), stable per device |
| `activationCode` | Last code entered, or `null`                                   |
| `activatedAt`    | When the code was stored, or `null`                            |
| `expiresAt`      | Server expiry, or `null`                                       |
| `appVersion`     | Version stored at activation/expiry time                       |
| `buildNumber`    | Always `null` on PC (kept for mobile schema parity)            |
| `majorVersion`   | Edition stored at activation time                              |
| `isActivated`    | `1` after a successful verification, else `0`                  |

`getActivationState()` in `src/services/activation.ts` mirrors mobile: it reads the row, expires it when the record is no longer active (clears `isActivated`, updates the stored version, clears `activationCode` only when `expiresAt` has passed), and creates the initial row on first launch.

## Flow

1. **Verify** — `verifyActivationCode(code)` reads the stored `productId` and the single `getAppVersion()` result, then POSTs to `https://jambite.app/api/activate/verify` with the signed-in user's Bearer JWT and `{ productId, code, appVersion, majorVersion }`.
2. **Handle the response** — same mapping as mobile:
   - `requiresReactivation` → failure, keeping the server's `reason`.
   - `valid !== true` → failure, server `reason` if present, otherwise the plain invalid-code copy.
   - HTTP >= 500 → `networkError: true`; 401 / 429 keep their own copy.
   - `valid === true` → success with `expiresAt`; **no receipt is required**.
3. **Persist** — `storeActivation(productId, code, expiresAt)` writes the row with `isActivated: 1` and the current version. A failed write leaves the gate closed.
4. **Gate** — `evaluatePracticeGate()` is the only local policy, read through `usePracticeGate()`. It applies mobile's `isActivationRecordActive()` from `src/helpers/gate.ts`: active only when `isActivated` is set, the stored `majorVersion` is not older than the running app's, and `expiresAt` has not passed. Reasons are `ok`, `inactive`, `expired`, `error`.

No other gate reasons exist (`clock`, `storage`, `product_id`, `edition`, `device` were removed). No stored-vs-live Product ID comparison, no trusted time high-water mark, no `Date` header reads, no receipt schema or public-key registry, and no re-verification at boot.

## Copy

Only the remaining outcomes have copy (`src/helpers/activation-copy.ts`):

| Outcome                | Copy source                                                                        |
| ---------------------- | ---------------------------------------------------------------------------------- |
| `inactive` / `ok`      | none (normal, unactivated state)                                                   |
| `expired`              | "Your activation has expired. Get a new code for this Product ID."                 |
| `error`                | "We couldn't check your activation on this device. Restart the app and try again." |
| Invalid code           | "That code doesn't match this Product ID. Check the ID and try again."             |
| `requiresReactivation` | server `reason`, else short edition copy                                           |
| 401 / 429 / 5xx        | existing session / rate-limit / server-error copy                                  |

## Tests

Mocked Vitest only (Neon is paused): `tests/helpers/gate.test.ts` covers the pure record rule; `tests/libraries/verify-activation.test.ts` covers the request body and response mapping; `tests/services/activation-gate.test.ts` and `tests/components/activation-page.test.tsx` cover the store and page.