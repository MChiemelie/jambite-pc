# Desktop release pipeline

Windows only. One NSIS installer per tagged release, published on GitHub Releases, with Tauri's updater handling same-major updates.

## Triggers and jobs

- **CI** (`.github/workflows/ci.yml`): pull requests and pushes to `main`, on `windows-latest`. Runs `pnpm check`, `pnpm knip`, `pnpm test`, `pnpm build`, `cargo check`, `cargo test` — nothing else.
- **Release** (`.github/workflows/release.yml`): push of a `v<version>` tag, on `windows-latest`. Verifies inputs, then `tauri-apps/tauri-action@v1` builds the NSIS bundle, signs the updater artifact with `TAURI_SIGNING_PRIVATE_KEY`, generates `latest.json`, and publishes both to the release. `updaterJsonPreferNsis: true` because MSI is not built.

Only `.env` values that are public `VITE_` build-time constants are passed to the build, through repository **variables** (`vars.*`), never secrets: `VITE_APP_URL`, `VITE_BETTER_AUTH_URL`, `VITE_ACTIVATE_URL`, `VITE_GOOGLE_CLIENT_ID`. The release fails if any is missing. The updater public key must be in `src-tauri/tauri.conf.json`; the placeholder is rejected by the release workflow.

## Version

`src-tauri/tauri.conf.json` is the canonical version. `package.json` and `src-tauri/Cargo.toml` must carry the same value because `get_app_version()` reads `CARGO_PKG_VERSION` for the activation gate. The release workflow fails unless the tag (without `v`) equals all three. No version is invented at runtime.

## Updater

- Official `tauri-plugin-updater` + `@tauri-apps/plugin-updater`. Capability: `updater:default` (check, download, install, download-and-install).
- Endpoint: `https://github.com/mchiemelie/jambite-pc/releases/latest/download/latest.json`.
- `bundle.createUpdaterArtifacts: true` produces `*-setup.exe.sig`.
- `installMode: "passive"` shows only a progress window; NSIS installs per user (`installMode: "currentUser"`), so no administrator account is needed.
- `src/services/app-update.ts` uses `check()` as the only version source. The old `/api/version` fetch and the `getAppVersion()` coupling are gone.
- Pure policy in `src/helpers/version.ts`: the leading number is the annual edition. A **higher major** closes the update resource and shows the existing annual-edition modal — nothing is installed. A same-major update shows the small "Update available. Install and restart?" prompt. Unparseable versions fail closed.
- On Windows `downloadAndInstall()` exits the app and launches the installer, so `@tauri-apps/plugin-process` is not needed.

## WebView2 modes

From the Tauri Windows installer guide. WebView2 ships with Windows 10 (April 2018 or later) and Windows 11; the bootstrapper only runs when the runtime is missing. The updater bundle always uses `downloadBootstrapper`.

| Mode                         | Added size | Internet needed | Student without runtime or internet                                                   |
| ---------------------------- | ---------- | --------------- | ------------------------------------------------------------------------------------- |
| `downloadBootstrapper` (set) | 0 MB       | Yes, once       | Install finishes, first launch fails to start WebView2; app cannot open until online. |
| `embedBootstrapper`          | ~1.8 MB    | Yes, once       | Same as above; the small bootstrapper is local but still downloads the runtime.       |
| `offlineInstaller`           | ~127 MB    | No              | App installs and runs fully offline. Installer is ~127 MB larger for every student.   |
| `fixedVersion`               | ~180 MB    | No              | Works offline, but the app must ship its own WebView2 security patches.               |
| `skip`                       | 0 MB       | N/A             | App never runs where WebView2 is absent. Not used.                                    |

`downloadBootstrapper` is the default: no size cost, and essentially all target machines already have the runtime from Windows Update.

## Hosting

The repo `mchiemelie/jambite-pc` is public. Release assets are downloadable without a GitHub account and `latest.json` at `/releases/latest/download/latest.json` is a public URL, so the updater needs no auth and no extra service. If the repo is ever made private, both become private: the simplest fix is a separate public repo for release assets (or a public object store) and an endpoint pointing there.

## Code signing (report only, nothing wired)

| Option                         | Cost                                 | First-download SmartScreen                                                                                                         |
| ------------------------------ | ------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------- |
| None (current)                 | $0                                   | "Windows protected your PC", publisher "Unknown"; user must click More info → Run anyway. Enterprise policy can block it entirely. |
| Azure Artifact Signing (Basic) | ~$9.99/month                         | Publisher name verified; "unrecognized app" warning until reputation builds. Available only in eligible countries.                 |
| OV certificate                 | ~$150–300/year + token/cloud signing | Same reputation warning, verified publisher name.                                                                                  |
| EV certificate                 | ~$400+/year                          | Same as OV since 2024; the instant SmartScreen bypass was removed.                                                                 |

Unsigned updater packages use the same Tauri updater signature (Ed25519) independent of Authenticode. That signature proves the update came from us; it does **not** change SmartScreen. With no Authenticode signature, every new installer hash starts at zero reputation.