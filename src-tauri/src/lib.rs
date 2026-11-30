mod db_transaction;
mod oauth;
mod secure_crypto;
mod secure_store;

use db_transaction::SqlStatement;

use machineid_rs::{Encryption, HWIDComponent, IdBuilder};
use oauth::OAuthFlowRegistry;
use serde::Serialize;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePool};
use std::collections::HashMap;
use std::sync::Mutex;
use tauri::{AppHandle, Manager, State};
use tokio::time::{sleep, Duration};
use url::Url;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppVersionInfo {
    version: String,
    major_version: i32,
}

#[derive(Serialize)]
struct AuthFetchResponse {
    status: u16,
    headers: HashMap<String, String>,
    body: String,
}

struct AppState {
    pool: Mutex<Option<SqlitePool>>,
    auth_cookies: Mutex<HashMap<String, String>>,
    /// Set when the encrypted cookie jar could not be loaded at startup. Any
    /// auth command then fails closed instead of running with an empty jar.
    store_error: Mutex<Option<String>>,
    oauth: OAuthFlowRegistry,
}

fn pool_of(state: &AppState) -> Result<SqlitePool, String> {
    let guard = state.pool.lock().map_err(|_| "Failed to lock state")?;
    guard
        .as_ref()
        .ok_or_else(|| "Database pool not initialized".to_string())
        .cloned()
}

fn store_error_of(state: &AppState) -> Result<(), String> {
    let guard = state.store_error.lock().map_err(|_| "Failed to lock state")?;
    match guard.as_ref() {
        Some(error) => Err(error.clone()),
        None => Ok(()),
    }
}

/// Parses an HTTP date (`Expires` attribute) without adding a date crate.
fn parse_http_date(value: &str) -> Option<chrono::DateTime<chrono::Utc>> {
    use chrono::{DateTime, NaiveDateTime, TimeZone, Utc};
    let value = value.trim();
    if let Ok(date) = DateTime::parse_from_rfc2822(value) {
        return Some(date.with_timezone(&Utc));
    }
    // IMF-fixdate with a named UTC zone: "Sun, 06 Nov 1994 08:49:37 GMT".
    let (rest, zone) = value.rsplit_once(' ')?;
    if !matches!(zone, "GMT" | "UTC" | "UT") {
        return None;
    }
    NaiveDateTime::parse_from_str(rest, "%a, %d %b %Y %H:%M:%S")
        .ok()
        .map(|date| Utc.from_utc_datetime(&date))
}

/// Parses one `Set-Cookie` header into the jar. Deletion is recognised from
/// `Max-Age<=0` (any non-positive value, not just `0`) and from an `Expires`
/// date that is in the past, not just the Unix epoch string.
fn parse_set_cookie(header: &str, cookies: &mut HashMap<String, String>) {
    let (pair, attributes) = match header.split_once(';') {
        Some((pair, attributes)) => (pair, attributes),
        None => (header, ""),
    };
    let Some((name, value)) = pair.split_once('=') else {
        return;
    };
    let name = name.trim();
    if name.is_empty() {
        return;
    }

    let mut expired = false;
    for attribute in attributes.split(';') {
        let mut parts = attribute.trim().splitn(2, '=');
        let key = parts.next().unwrap_or("").trim();
        let value = parts.next().unwrap_or("").trim();
        if key.eq_ignore_ascii_case("max-age") {
            if let Ok(age) = value.parse::<i64>() {
                if age <= 0 {
                    expired = true;
                }
            }
        } else if key.eq_ignore_ascii_case("expires") {
            if parse_http_date(value)
                .map(|date| date <= chrono::Utc::now())
                .unwrap_or(false)
            {
                expired = true;
            }
        }
    }

    if expired {
        cookies.remove(name);
    } else {
        cookies.insert(name.to_string(), value.trim().to_string());
    }
}

/// Better Auth origin: default production host with optional runtime override.
fn configured_better_auth_url() -> String {
    std::env::var("JAMBITE_BETTER_AUTH_URL")
        .or_else(|_| std::env::var("VITE_BETTER_AUTH_URL"))
        .ok()
        .or_else(|| option_env!("VITE_BETTER_AUTH_URL").map(str::to_string))
        .unwrap_or_else(|| "https://jambite.app".to_string())
}

fn better_auth_base() -> Result<Url, String> {
    let raw = configured_better_auth_url();
    let base = Url::parse(raw.trim_end_matches('/'))
        .map_err(|_| "Invalid Better Auth URL configuration".to_string())?;
    if base.scheme() != "https" {
        return Err("Better Auth URL must use https".to_string());
    }
    Ok(base)
}

/// Accept only https on the configured host (and no credentials/userinfo).
fn validate_auth_url(raw: &str, base: &Url) -> Result<Url, String> {
    let target = Url::parse(raw).map_err(|_| "Invalid auth request URL".to_string())?;
    if target.scheme() != "https" {
        return Err("Only https auth requests are allowed".to_string());
    }
    if !target.username().is_empty() || target.password().is_some() {
        return Err("Credentials in auth URLs are not allowed".to_string());
    }
    if base.host_str().is_none() || target.host_str() != base.host_str() {
        return Err("Auth request host is not allowed".to_string());
    }
    if target.port_or_known_default() != base.port_or_known_default() {
        return Err("Auth request port is not allowed".to_string());
    }
    Ok(target)
}

/// Derives `Origin` from the configured host; never hardcode it.
fn origin_for(base: &Url) -> String {
    let host = base.host_str().unwrap_or("");
    match base.port() {
        Some(port) => format!("{}://{}:{}", base.scheme(), host, port),
        None => format!("{}://{}", base.scheme(), host),
    }
}

/// Hop-by-hop and forbidden headers the webview must not inject into a
/// proxied request. `Authorization` stays allowed: the Better Auth JWT plugin
/// may legitimately send it and no cookie/secret is derived from it here.
fn is_forbidden_request_header(name: &str) -> bool {
    matches!(
        name,
        "host"
            | "content-length"
            | "origin"
            | "referer"
            | "cookie"
            | "cookie2"
            | "set-cookie"
            | "connection"
            | "proxy-connection"
            | "keep-alive"
            | "transfer-encoding"
            | "upgrade"
            | "te"
            | "trailer"
            | "proxy-authenticate"
            | "proxy-authorization"
            | "date"
            | "expect"
            | "via"
    )
}

/// Formats the first 16 ASCII-hex characters of a raw machine ID as
/// `XXXX-XXXX-XXXX-XXXX` (uppercase). Pure so the contract is testable.
fn format_product_id(raw: &str) -> Result<String, String> {
    let bytes = raw.as_bytes();
    if bytes.len() < 16 {
        return Err("Machine ID is too short to derive a Product ID".to_string());
    }
    if !bytes[..16].iter().all(|b| b.is_ascii_hexdigit()) {
        return Err("Machine ID must be hexadecimal".to_string());
    }
    // All 16 leading bytes are ASCII, so byte index 16 is a char boundary.
    let hex = raw[..16].to_uppercase();
    Ok(format!(
        "{}-{}-{}-{}",
        &hex[0..4], &hex[4..8], &hex[8..12], &hex[12..16]
    ))
}

fn get_device_id(_app: &AppHandle) -> Result<String, String> {
    let mut builder = IdBuilder::new(Encryption::SHA256);
    builder.add_component(HWIDComponent::SystemID);

    let id = builder
        .build("jambite")
        .map_err(|e| format!("Failed to generate Product ID: {:?}", e))?;
    format_product_id(&id)
}

#[tauri::command]
fn get_product_id(app: AppHandle) -> Result<String, String> {
    get_device_id(&app)
}

/// Returns the current app version info from Cargo.
#[tauri::command]
fn get_app_version() -> Result<AppVersionInfo, String> {
    let version = env!("CARGO_PKG_VERSION");
    let major_str = version.split('.').next().unwrap_or("");
    let major_version = major_str
        .parse::<i32>()
        .map_err(|_| format!("Invalid major version in CARGO_PKG_VERSION: {version}"))?;

    Ok(AppVersionInfo {
        version: version.to_string(),
        major_version,
    })
}

/// Proxies a Better Auth request through the desktop app. The cookie jar is
/// encrypted at rest and reloaded at startup; any store failure is fatal here.
#[tauri::command]
async fn auth_fetch(
    state: State<'_, AppState>,
    url: String,
    method: String,
    headers: Option<HashMap<String, String>>,
    body: Option<String>,
) -> Result<AuthFetchResponse, String> {
    store_error_of(&state)?;
    let base = better_auth_base()?;
    let target = validate_auth_url(&url, &base)?;

    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|_| "auth_fetch client error".to_string())?;
    let request_method = reqwest::Method::from_bytes(method.as_bytes())
        .map_err(|_| "auth_fetch method error".to_string())?;

    let mut request = client.request(request_method, target);
    request = request.header("Origin", origin_for(&base));

    if let Some(headers) = headers {
        for (key, value) in headers {
            if is_forbidden_request_header(&key.to_lowercase()) {
                continue;
            }
            request = request.header(key, value);
        }
    }

    let cookie_header = {
        let cookies = state.auth_cookies.lock().map_err(|_| "auth cookie lock")?;
        cookies
            .iter()
            .map(|(name, value)| format!("{}={}", name, value))
            .collect::<Vec<_>>()
            .join("; ")
    };
    if !cookie_header.is_empty() {
        request = request.header("Cookie", cookie_header);
    }

    if let Some(body) = body {
        request = request.body(body);
    }

    let response = request
        .send()
        .await
        .map_err(|_| "auth_fetch request failed".to_string())?;
    let status = response.status().as_u16();

    let mut out_headers: HashMap<String, String> = HashMap::new();
    let mut set_cookie_values: Vec<String> = Vec::new();
    for (key, value) in response.headers() {
        if key.as_str().eq_ignore_ascii_case("set-cookie") {
            if let Ok(value) = value.to_str() {
                set_cookie_values.push(value.to_string());
            }
            continue;
        }
        if let Ok(value) = value.to_str() {
            out_headers.insert(key.to_string(), value.to_string());
        }
    }

    let body = response
        .text()
        .await
        .map_err(|_| "auth_fetch body error".to_string())?;

    let mut cookies = {
        let guard = state.auth_cookies.lock().map_err(|_| "auth cookie lock")?;
        guard.clone()
    };
    for header in set_cookie_values {
        parse_set_cookie(&header, &mut cookies);
    }

    // Persist the updated jar before acknowledging the response. A failure
    // here makes the whole command fail; we never continue with a jar that
    // exists only in memory.
    let pool = pool_of(&state)?;
    secure_store::save_cookie_jar(&pool, &cookies).await?;
    {
        let mut guard = state.auth_cookies.lock().map_err(|_| "auth cookie lock")?;
        *guard = cookies;
    }

    Ok(AuthFetchResponse {
        status,
        headers: out_headers,
        body,
    })
}

/// Clears the auth cookie jar (sign out / reset) and persists the empty jar.
#[tauri::command]
async fn clear_auth_cookies(state: State<'_, AppState>) -> Result<(), String> {
    store_error_of(&state)?;
    let previous = {
        let mut guard = state.auth_cookies.lock().map_err(|_| "auth cookie lock")?;
        std::mem::take(&mut *guard)
    };
    let pool = pool_of(&state)?;
    if let Err(error) = secure_store::save_cookie_jar(&pool, &HashMap::new()).await {
        // Restore in-memory state so memory and disk do not diverge silently.
        let mut guard = state.auth_cookies.lock().map_err(|_| "auth cookie lock")?;
        *guard = previous;
        return Err(error);
    }
    Ok(())
}

/// Drops every local table and restarts the app. Used by the reset flow.
#[tauri::command]
async fn reset_app_data(state: State<'_, AppState>, app: AppHandle) -> Result<(), String> {
    let pool = pool_of(&state)?;

    let rows: Vec<(String,)> = sqlx::query_as(
        "SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'",
    )
    .fetch_all(&pool)
    .await
    .map_err(|e| format!("Failed to fetch tables: {}", e))?;

    for (table_name,) in rows {
        let sql = format!("DROP TABLE IF EXISTS \"{}\"", table_name);
        if let Err(e) = sqlx::query(&sql).execute(&pool).await {
            println!("Failed to drop table {}: {}", table_name, e);
        }
    }

    let _ = sqlx::query("DROP TABLE IF EXISTS _sqlx_migrations")
        .execute(&pool)
        .await;
    let _ = sqlx::query("DROP TABLE IF EXISTS __tauri_plugin_sql_history")
        .execute(&pool)
        .await;

    if let Err(e) = sqlx::query("VACUUM").execute(&pool).await {
        println!("Failed to vacuum: {}", e);
    }

    {
        let mut cookies = state.auth_cookies.lock().map_err(|_| "auth cookie lock")?;
        cookies.clear();
    }

    let clean_dir = |path: std::path::PathBuf| {
        if let Ok(entries) = std::fs::read_dir(&path) {
            for entry in entries.flatten() {
                let p = entry.path();
                let _ = std::fs::remove_file(&p);
                let _ = std::fs::remove_dir_all(&p);
            }
        }
    };

    if let Ok(p) = app.path().app_config_dir() {
        clean_dir(p);
    }
    if let Ok(p) = app.path().app_data_dir() {
        clean_dir(p);
    }
    if let Ok(p) = app.path().app_local_data_dir() {
        clean_dir(p);
    }

    app.restart();
}

/// Opens a URL in the system default browser. Only Google's authorization
/// endpoint (or the exact URL generated by a live OAuth flow) is allowed.
#[tauri::command]
fn open_url(state: State<'_, AppState>, url: String) -> Result<(), String> {
    if !state.oauth.is_allowed_open_url(&url) {
        return Err("URL is not allowed".to_string());
    }
    #[cfg(windows)]
    {
        // Quote the allowlisted URL so cmd never treats `&` in the query as a
        // command separator.
        let quoted = format!("\"{}\"", url);
        std::process::Command::new("cmd")
            .args(["/C", "start", "\"\"", &quoted])
            .spawn()
            .map(|_| ())
            .map_err(|_| "open_url failed".to_string())
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&url)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("open_url failed: {}", e))
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&url)
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("open_url failed: {}", e))
    }
}

#[tauri::command]
async fn fetch_rss(url: String) -> Result<String, String> {
    let client = reqwest::Client::builder()
        .user_agent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36")
        .build()
        .map_err(|e| format!("Client build error: {}", e))?;

    let mut last_err = "No attempts made".to_string();
    for attempt in 0..3 {
        match client.get(&url).send().await {
            Ok(resp) => {
                let status = resp.status();
                if status.is_success() {
                    match resp.text().await {
                        Ok(text) => return Ok(text),
                        Err(e) => last_err = format!("Failed to read text: {}", e),
                    }
                } else {
                    last_err = format!(
                        "HTTP status {} {}",
                        status.as_u16(),
                        status.canonical_reason().unwrap_or("")
                    );
                }
            }
            Err(e) => {
                last_err = format!("Failed to connect: {}", e);
            }
        }
        if attempt < 2 {
            sleep(Duration::from_millis(1000 * (attempt + 1))).await;
        }
    }
    Err(last_err)
}

/// `secure_store_set({key,value})` — value is DPAPI-sealed before SQLite.
#[tauri::command]
async fn secure_store_set(
    state: State<'_, AppState>,
    key: String,
    value: String,
) -> Result<(), String> {
    let pool = pool_of(&state)?;
    secure_store::set(&pool, &key, &value).await
}

/// `secure_store_get({key})` — decrypts on read and migrates legacy plaintext.
#[tauri::command]
async fn secure_store_get(
    state: State<'_, AppState>,
    key: String,
) -> Result<Option<String>, String> {
    let pool = pool_of(&state)?;
    secure_store::get(&pool, &key).await
}

#[tauri::command]
async fn secure_store_delete(state: State<'_, AppState>, key: String) -> Result<(), String> {
    let pool = pool_of(&state)?;
    secure_store::delete(&pool, &key).await
}

// Legacy command names kept as aliases so an older webview cannot silently
// lose its secrets during a staged rollout.
#[tauri::command]
async fn store_secure_secret(
    state: State<'_, AppState>,
    key: String,
    value: String,
) -> Result<(), String> {
    secure_store_set(state, key, value).await
}

#[tauri::command]
async fn get_secure_secret(
    state: State<'_, AppState>,
    key: String,
) -> Result<Option<String>, String> {
    secure_store_get(state, key).await
}

#[tauri::command]
async fn delete_secure_secret(state: State<'_, AppState>, key: String) -> Result<(), String> {
    secure_store_delete(state, key).await
}

/// Resolve the runtime DB and its backup in the same directory Rust uses at startup.
fn app_db_paths(app: &AppHandle) -> Result<(std::path::PathBuf, std::path::PathBuf), String> {
    let dir = app
        .path()
        .app_config_dir()
        .map_err(|e| format!("Failed to resolve app config dir: {}", e))?;
    Ok((dir.join("jambite.db"), dir.join("jambite.db.bak")))
}

/// Called by the TypeScript migration before it writes anything.
#[tauri::command]
fn backup_database(app: AppHandle) -> Result<(), String> {
    let (db_path, backup_path) = app_db_paths(&app)?;
    if db_path.exists() {
        std::fs::copy(&db_path, &backup_path)
            .map_err(|e| format!("Failed to back up database: {}", e))?;
    }
    Ok(())
}

/// Called when a migration fails: close Rust's pool, restore the file, reopen.
#[tauri::command]
async fn restore_database_backup(
    state: State<'_, AppState>,
    app: AppHandle,
) -> Result<(), String> {
    let (db_path, backup_path) = app_db_paths(&app)?;
    if !backup_path.exists() {
        return Err("No database backup found".to_string());
    }

    let pool = {
        let mut guard = state.pool.lock().map_err(|_| "Failed to lock state")?;
        guard.take()
    };
    if let Some(pool) = pool {
        pool.close().await;
    }

    std::fs::copy(&backup_path, &db_path)
        .map_err(|e| format!("Failed to restore database: {}", e))?;

    let options = SqliteConnectOptions::new()
        .filename(&db_path)
        .create_if_missing(true)
        // Contend politely with the plugin's WAL pool instead of surfacing
        // SQLITE_BUSY when a transaction overlaps another connection.
        .busy_timeout(std::time::Duration::from_millis(5000));
    let restored = SqlitePool::connect_with(options)
        .await
        .map_err(|e| format!("Failed to reopen restored database: {}", e))?;
    {
        let mut guard = state.pool.lock().map_err(|_| "Failed to lock state")?;
        *guard = Some(restored);
    }
    Ok(())
}

/// Executes an ordered SQL batch atomically on the Rust-owned pool.
/// App-defined commands need no capability permission; capabilities govern
/// plugins and core APIs only.
#[tauri::command]
async fn execute_transaction(
    state: State<'_, AppState>,
    statements: Vec<SqlStatement>,
) -> Result<(), String> {
    let pool = pool_of(&state)?;
    db_transaction::execute_transaction(&pool, &statements).await
}

pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .setup(|app| {
            let handle = app.handle().clone();
            tauri::async_runtime::block_on(async move {
                let app_data_dir = handle
                    .path()
                    .app_config_dir()
                    .expect("failed to get data dir");
                if !app_data_dir.exists() {
                    let _ = std::fs::create_dir_all(&app_data_dir);
                }
                let db_path = app_data_dir.join("jambite.db");

                let options = SqliteConnectOptions::new()
                    .filename(db_path)
                    .create_if_missing(true)
                    // The plugin keeps its own WAL pool; wait for locks rather
                    // than failing with SQLITE_BUSY during a batch.
                    .busy_timeout(std::time::Duration::from_millis(5000));

                match SqlitePool::connect_with(options).await {
                    Ok(pool) => {
                        // The TypeScript layer owns the app schema. Rust only
                        // needs `secure_store` for device-local secrets.
                        let _ = sqlx::query(
                            "CREATE TABLE IF NOT EXISTS secure_store (
                                key TEXT PRIMARY KEY,
                                value TEXT NOT NULL,
                                updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
                            )",
                        )
                        .execute(&pool)
                        .await;

                        let state = AppState {
                            pool: Mutex::new(Some(pool.clone())),
                            auth_cookies: Mutex::new(HashMap::new()),
                            store_error: Mutex::new(None),
                            oauth: OAuthFlowRegistry::default(),
                        };
                        match secure_store::load_cookie_jar(&pool).await {
                            Ok(jar) => {
                                *state.auth_cookies.lock().expect("cookie lock poisoned") = jar;
                            }
                            Err(error) => {
                                *state.store_error.lock().expect("store error lock poisoned") =
                                    Some(error);
                            }
                        }
                        handle.manage(state);
                    }
                    Err(e) => {
                        eprintln!("Failed to initialize backend SQL pool: {}", e);
                        handle.manage(AppState {
                            pool: Mutex::new(None),
                            auth_cookies: Mutex::new(HashMap::new()),
                            store_error: Mutex::new(Some(
                                "Database pool not initialized".to_string(),
                            )),
                            oauth: OAuthFlowRegistry::default(),
                        });
                    }
                }
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_product_id,
            get_app_version,
            auth_fetch,
            open_url,
            clear_auth_cookies,
            reset_app_data,
            backup_database,
            restore_database_backup,
            execute_transaction,
            fetch_rss,
            secure_store_set,
            secure_store_get,
            secure_store_delete,
            store_secure_secret,
            get_secure_secret,
            delete_secure_secret,
            oauth::start_google_oauth,
            oauth::google_oauth_outcome,
            oauth::cancel_google_oauth,
            oauth::stop_google_oauth
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}

#[cfg(test)]
mod tests {
    use super::*;

    fn jar() -> HashMap<String, String> {
        let mut cookies = HashMap::new();
        cookies.insert("session".to_string(), "abc".to_string());
        cookies
    }

    #[test]
    fn parse_set_cookie_handles_max_age_variants() {
        let mut cookies = jar();
        parse_set_cookie("session=def; Path=/", &mut cookies);
        assert_eq!(cookies["session"], "def");

        parse_set_cookie("session=def; Max-Age=0; Path=/", &mut cookies);
        assert!(!cookies.contains_key("session"));

        cookies.insert("session".to_string(), "abc".to_string());
        parse_set_cookie("session=def; Max-Age=-1", &mut cookies);
        assert!(!cookies.contains_key("session"));

        cookies.insert("session".to_string(), "abc".to_string());
        parse_set_cookie("session=def; MAX-AGE=1; Secure", &mut cookies);
        assert_eq!(cookies["session"], "def");
    }

    #[test]
    fn parse_set_cookie_handles_expires_dates() {
        let mut cookies = jar();
        parse_set_cookie(
            "session=def; Expires=Thu, 01 Jan 1970 00:00:00 GMT",
            &mut cookies,
        );
        assert!(!cookies.contains_key("session"));

        cookies.insert("session".to_string(), "abc".to_string());
        parse_set_cookie(
            "session=def; Expires=Wed, 01 Jan 2020 00:00:00 GMT",
            &mut cookies,
        );
        assert!(!cookies.contains_key("session"));

        cookies.insert("session".to_string(), "abc".to_string());
        parse_set_cookie(
            "session=def; Expires=Wed, 01 Jan 2100 00:00:00 GMT",
            &mut cookies,
        );
        assert_eq!(cookies["session"], "def");
    }

    #[test]
    fn parse_set_cookie_keeps_base64_values_and_ignores_empty_names() {
        let mut cookies = HashMap::new();
        parse_set_cookie("jwt=a+b/c==; Path=/; HttpOnly", &mut cookies);
        assert_eq!(cookies["jwt"], "a+b/c==");
        parse_set_cookie("=orphan; Path=/", &mut cookies);
        assert_eq!(cookies.len(), 1);
    }

    #[test]
    fn auth_url_host_allowlist() {
        let base = better_auth_base().expect("default config must parse");
        assert!(validate_auth_url("https://jambite.app/api/auth/session", &base).is_ok());
        assert!(validate_auth_url(
            "https://jambite.app:443/api/auth/get-session",
            &base
        )
        .is_ok());
        assert!(validate_auth_url("https://evil.example/api/auth/session", &base).is_err());
        assert!(validate_auth_url("http://jambite.app/api/auth/session", &base).is_err());
        assert!(validate_auth_url("https://jambite.app:8443/api/auth/session", &base).is_err());
        assert!(validate_auth_url("https://user@jambite.app/api/auth", &base).is_err());
    }

    #[test]
    fn origin_is_derived_from_config() {
        let base = better_auth_base().expect("default config must parse");
        assert_eq!(origin_for(&base), "https://jambite.app");
        let dev = Url::parse("https://dev.jambite.app:8443").unwrap();
        assert_eq!(origin_for(&dev), "https://dev.jambite.app:8443");
    }

    #[test]
    fn forbidden_request_headers_are_stripped() {
        for name in [
            "Host",
            "Content-Length",
            "Origin",
            "Cookie",
            "Set-Cookie",
            "Connection",
            "Transfer-Encoding",
            "Proxy-Authorization",
        ] {
            assert!(is_forbidden_request_header(&name.to_lowercase()), "{name}");
        }
        assert!(!is_forbidden_request_header("content-type"));
        assert!(!is_forbidden_request_header("authorization"));
    }

    #[test]
    fn format_product_id_uses_first_16_hex_chars_of_64_char_id() {
        let raw = "a1b2c3d4e5f60718293a4b5c6d7e8f900102030405060708090a0b0c0d0e0f00";
        assert_eq!(raw.len(), 64);
        assert_eq!(
            format_product_id(raw).expect("64-char hex id must format"),
            "A1B2-C3D4-E5F6-0718"
        );
    }

    #[test]
    fn format_product_id_uppercases_lowercase_hex() {
        assert_eq!(
            format_product_id("abcdef0123456789").expect("lowercase hex must format"),
            "ABCD-EF01-2345-6789"
        );
    }

    #[test]
    fn format_product_id_rejects_short_and_non_hex_input() {
        // One byte short of the required 16.
        assert!(format_product_id("abcdef012345678").is_err());
        // Exactly 16 bytes, but the last one is not hex.
        assert!(format_product_id("abcdef012345678g").is_err());
        assert!(format_product_id("zzzzzzzzzzzzzzzzzzzz").is_err());
        // Multi-byte characters must be rejected, not sliced into a panic.
        assert!(format_product_id("éééééééééééééééé").is_err());
    }
}

/// Golden vectors generated from baseline commit 93999ef: proves the
/// `format_product_id` refactor produces byte-identical ProductIds.
#[cfg(test)]
mod product_id_golden_tests {
    use super::*;

    #[test]
    fn format_product_id_matches_baseline_93999ef() {
        let vectors: &[(&str, &str, &str)] = &[
        ("all_zeroes", "0000000000000000000000000000000000000000000000000000000000000000", "0000-0000-0000-0000"),
        ("all_lower_f", "ffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffffff", "FFFF-FFFF-FFFF-FFFF"),
        ("all_upper_f", "FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF", "FFFF-FFFF-FFFF-FFFF"),
        ("all_digits", "0123456789012345678901234567890123456789012345678901234567890123", "0123-4567-8901-2345"),
        ("seq_lower_hex", "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef", "0123-4567-89AB-CDEF"),
        ("seq_upper_hex", "0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF0123456789ABCDEF", "0123-4567-89AB-CDEF"),
        ("mixed_case_seq", "aAbBcCdDeEfF0123456789aAbBcCdDeEfF0123456789aAbBcCdDeEfF01234567", "AABB-CCDD-EEFF-0123"),
        ("lower_letters_only", "abcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdefabcd", "ABCD-EFAB-CDEF-ABCD"),
        ("upper_letters_only", "ABCDEFABCDEFABCDEFABCDEFABCDEFABCDEFABCDEFABCDEFABCDEFABCDEFABCD", "ABCD-EFAB-CDEF-ABCD"),
        ("digits_descending", "9876543210987654321098765432109876543210987654321098765432109876", "9876-5432-1098-7654"),
        ("lower16_then_zeroes", "a1b2c3d4e5f60718000000000000000000000000000000000000000000000000", "A1B2-C3D4-E5F6-0718"),
        ("upper16_then_ffff", "A1B2C3D4E5F60718FFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFFF", "A1B2-C3D4-E5F6-0718"),
        ("digits16_then_letters", "0123456789012345abcdefabcdefabcdefabcdefabcdefabcdefabcdefabcdef", "0123-4567-8901-2345"),
        ("f0_first16_then_mixed", "f0f0f0f0f0f0f0f0a1b2c3d4e5f60718a1b2c3d4e5f60718a1b2c3d4e5f60718", "F0F0-F0F0-F0F0-F0F0"),
        ("repo_existing_test_vec", "a1b2c3d4e5f60718293a4b5c6d7e8f900102030405060708090a0b0c0d0e0f00", "A1B2-C3D4-E5F6-0718"),
        ("seeded_random_lower", "696577a835e6369c7237b8824a03390cab2c9ab62a663deaad952a25fe5ba463", "6965-77A8-35E6-369C"),
        ("seeded_random_upper", "696577A835E6369C7237B8824A03390CAB2C9AB62A663DEAAD952A25FE5BA463", "6965-77A8-35E6-369C"),
        ("seeded_random_mixed", "696577a835e6369C7237b8824A03390CaB2C9Ab62A663DeAaD952A25fE5Ba463", "6965-77A8-35E6-369C"),
        ("deadbeef_lower", "deadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeefdeadbeef", "DEAD-BEEF-DEAD-BEEF"),
        ("deadbeef_upper", "DEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEFDEADBEEF", "DEAD-BEEF-DEAD-BEEF"),
        ("cafe_babe_mixed", "cafeBABEcafeBABEcafeBABEcafeBABEcafeBABEcafeBABEcafeBABEcafeBABE", "CAFE-BABE-CAFE-BABE"),
        ("zeroes16_then_ffff", "0000000000000000ffffffffffffffffffffffffffffffffffffffffffffffff", "0000-0000-0000-0000"),
        ("ffff16_then_zeroes", "ffffffffffffffff000000000000000000000000000000000000000000000000", "FFFF-FFFF-FFFF-FFFF"),
        ("alternating_case_blocks", "aAaAaAaAaAaAaAaA0000000000000000fFfFfFfFfFfFfFfF9999999999999999", "AAAA-AAAA-AAAA-AAAA"),
        ("odd_mix_tail_focused", "9aBcDeF012345678Ff00eEFf00eEFf00eEFf00eEFf00eEFf00eEFf00eEFf00eE", "9ABC-DEF0-1234-5678"),
        ];
        assert_eq!(vectors.len(), 25);
        for (name, input, expected) in vectors {
            let actual = format_product_id(input)
                .unwrap_or_else(|e| panic!("{name}: format_product_id failed: {e}"));
            assert_eq!(actual, *expected, "golden vector '{name}'");
        }
    }
}
