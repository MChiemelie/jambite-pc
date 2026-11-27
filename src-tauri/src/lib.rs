mod oauth;

use machineid_rs::{Encryption, HWIDComponent, IdBuilder};
use oauth::OAuthFlowHandle;
use sqlx::sqlite::{SqliteConnectOptions, SqlitePool};
use tauri::{AppHandle, Manager, State};
use std::collections::HashMap;
use std::sync::Mutex;
use serde::Serialize;
use tokio::time::{sleep, Duration};

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct AppVersionInfo {
    version: String,
    build_number: String,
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
    oauth: Mutex<Option<OAuthFlowHandle>>,
}

/// Parses one `Set-Cookie` header value into the cookie jar.
/// Respects `Max-Age=0` / expired `Expires` by removing the cookie.
fn parse_set_cookie(header: &str, cookies: &mut HashMap<String, String>) {
    let Some((pair, attributes)) = header.split_once(';') else {
        return;
    };
    let Some((name, value)) = pair.split_once('=') else {
        return;
    };
    let name = name.trim();
    if name.is_empty() {
        return;
    }
    let lower = attributes.to_lowercase();
    let expired = lower.contains("max-age=0")
        || lower.contains("max-age=") && lower.contains("max-age=0")
        || lower.contains("expires=thu, 01 jan 1970")
        || lower.contains("expires=wed, 01 jan 1970")
        || lower.contains("expires=thu, 01 jan 1970");
    if expired {
        cookies.remove(name);
    } else {
        cookies.insert(name.to_string(), value.trim().to_string());
    }
}

fn get_device_id(_app: &AppHandle) -> Result<String, String> {
    let mut builder = IdBuilder::new(Encryption::SHA256);
    builder.add_component(HWIDComponent::SystemID);

    builder
        .build("jambite")
        .map(|id| {
            let raw = id[0..16].to_uppercase();
            format!("{}-{}-{}-{}", &raw[0..4], &raw[4..8], &raw[8..12], &raw[12..16])
        })
        .map_err(|e| format!("Failed to generate Product ID: {:?}", e))
}

#[tauri::command]
fn get_product_id(app: AppHandle) -> Result<String, String> {
    get_device_id(&app)
}

/// Returns the current app version info from Cargo.
#[tauri::command]
fn get_app_version() -> Result<AppVersionInfo, String> {
    let version = env!("CARGO_PKG_VERSION");
    let major_str = version.split('.').next().unwrap_or("2026");
    let parsed_major = major_str.parse::<i32>().unwrap_or(2026);
    let major_version = if parsed_major < 2026 { 2026 } else { parsed_major };

    let build_number = option_env!("VERGEN_BUILD_TIMESTAMP")
        .unwrap_or(&chrono::Utc::now().timestamp().to_string())
        .to_string();

    Ok(AppVersionInfo {
        version: version.to_string(),
        build_number,
        major_version,
    })
}

/// Proxies a Better Auth request through the desktop app.
///
/// Why: the webview origin (`http://tauri.localhost` / `http://localhost:4000`)
/// is not a trusted Better Auth origin, and the browser hides `Set-Cookie`
/// from JavaScript. This command carries the session cookie jar in Rust and
/// presents the backend's own origin, so the Better Auth client works.
#[tauri::command]
async fn auth_fetch(
    state: State<'_, AppState>,
    url: String,
    method: String,
    headers: Option<HashMap<String, String>>,
    body: Option<String>,
) -> Result<AuthFetchResponse, String> {
    let client = reqwest::Client::builder()
        .redirect(reqwest::redirect::Policy::none())
        .build()
        .map_err(|e| format!("auth_fetch client error: {}", e))?;

    let request_method = reqwest::Method::from_bytes(method.as_bytes())
        .map_err(|e| format!("auth_fetch method error: {}", e))?;

    let mut request = client.request(request_method, &url);

    // The backend checks Origin against trustedOrigins. The PC is a native
    // client, so present the backend's own origin.
    request = request.header("Origin", "https://jambite.app");

    if let Some(headers) = headers {
        for (key, value) in headers {
            let lower = key.to_lowercase();
            if matches!(
                lower.as_str(),
                "host" | "content-length" | "origin" | "cookie" | "set-cookie"
            ) {
                continue;
            }
            request = request.header(key, value);
        }
    }

    {
        let cookies = state.auth_cookies.lock().map_err(|_| "auth cookie lock")?;
        let cookie_header = cookies
            .iter()
            .map(|(name, value)| format!("{}={}", name, value))
            .collect::<Vec<_>>()
            .join("; ");
        if !cookie_header.is_empty() {
            request = request.header("Cookie", cookie_header);
        }
    }

    if let Some(body) = body {
        request = request.body(body);
    }

    let response = request
        .send()
        .await
        .map_err(|e| format!("auth_fetch request failed: {}", e))?;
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
        .map_err(|e| format!("auth_fetch body error: {}", e))?;

    {
        let mut cookies = state.auth_cookies.lock().map_err(|_| "auth cookie lock")?;
        for header in set_cookie_values {
            parse_set_cookie(&header, &mut cookies);
        }
    }

    Ok(AuthFetchResponse {
        status,
        headers: out_headers,
        body,
    })
}

/// Clears the auth cookie jar (sign out / reset).
#[tauri::command]
async fn clear_auth_cookies(state: State<'_, AppState>) -> Result<(), String> {
    let mut cookies = state.auth_cookies.lock().map_err(|_| "auth cookie lock")?;
    cookies.clear();
    Ok(())
}

/// Drops every local table and restarts the app. Used by the reset flow.
#[tauri::command]
async fn reset_app_data(state: State<'_, AppState>, app: AppHandle) -> Result<(), String> {
    let pool = {
        let pool_guard = state.pool.lock().map_err(|_| "Failed to lock state")?;
        pool_guard.as_ref().ok_or("Database pool not initialized")?.clone()
    };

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

/// Opens a URL in the system default browser.
#[tauri::command]
fn open_url(url: String) -> Result<(), String> {
    #[cfg(windows)]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &url])
            .spawn()
            .map(|_| ())
            .map_err(|e| format!("open_url failed: {}", e))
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

#[tauri::command]
async fn store_secure_secret(
    state: State<'_, AppState>,
    key: String,
    value: String,
) -> Result<(), String> {
    let pool = {
        let pool_guard = state.pool.lock().map_err(|_| "Failed to lock state")?;
        pool_guard.as_ref().ok_or("Database pool not initialized")?.clone()
    };

    let query = "INSERT INTO secure_store (key, value, updated_at) VALUES ($1, $2, CURRENT_TIMESTAMP)
                 ON CONFLICT(key) DO UPDATE SET value = $2, updated_at = CURRENT_TIMESTAMP";

    sqlx::query(query)
        .bind(&key)
        .bind(&value)
        .execute(&pool)
        .await
        .map_err(|e| format!("Failed to store secret: {}", e))?;

    Ok(())
}

#[tauri::command]
async fn get_secure_secret(
    state: State<'_, AppState>,
    key: String,
) -> Result<Option<String>, String> {
    let pool = {
        let pool_guard = state.pool.lock().map_err(|_| "Failed to lock state")?;
        pool_guard.as_ref().ok_or("Database pool not initialized")?.clone()
    };

    let query = "SELECT value FROM secure_store WHERE key = $1";

    let result = sqlx::query_as::<_, (String,)>(query)
        .bind(&key)
        .fetch_optional(&pool)
        .await
        .map_err(|e| format!("Failed to get secret: {}", e))?;

    Ok(result.map(|r| r.0))
}

#[tauri::command]
async fn delete_secure_secret(
    state: State<'_, AppState>,
    key: String,
) -> Result<(), String> {
    let pool = {
        let pool_guard = state.pool.lock().map_err(|_| "Failed to lock state")?;
        pool_guard.as_ref().ok_or("Database pool not initialized")?.clone()
    };

    let query = "DELETE FROM secure_store WHERE key = $1";

    sqlx::query(query)
        .bind(&key)
        .execute(&pool)
        .await
        .map_err(|e| format!("Failed to delete secret: {}", e))?;

    Ok(())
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
        .create_if_missing(true);
    let restored = SqlitePool::connect_with(options)
        .await
        .map_err(|e| format!("Failed to reopen restored database: {}", e))?;
    {
        let mut guard = state.pool.lock().map_err(|_| "Failed to lock state")?;
        *guard = Some(restored);
    }
    Ok(())
}

pub fn run() {
    tauri::Builder::default()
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
                    .create_if_missing(true);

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

                        handle.manage(AppState {
                            pool: Mutex::new(Some(pool)),
                            auth_cookies: Mutex::new(HashMap::new()),
                            oauth: Mutex::new(None),
                        });
                    }
                    Err(e) => {
                        eprintln!("Failed to initialize backend SQL pool: {}", e);
                        handle.manage(AppState {
                            pool: Mutex::new(None),
                            auth_cookies: Mutex::new(HashMap::new()),
                            oauth: Mutex::new(None),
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
            fetch_rss,
            store_secure_secret,
            get_secure_secret,
            delete_secure_secret,
            oauth::start_google_oauth,
            oauth::google_oauth_outcome,
            oauth::stop_google_oauth
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
