//! Encrypted access to the `secure_store` SQLite table.
//!
//! Every value is sealed with DPAPI before it touches the database and opened
//! on read. Legacy plaintext rows are migrated transparently on first read.
//! All failures propagate — there is deliberately no plaintext fallback.

use crate::secure_crypto;
use sqlx::sqlite::SqlitePool;
use std::collections::HashMap;

pub const COOKIE_JAR_KEY: &str = "jambite_cookie_jar";

const UPSERT: &str = "INSERT INTO secure_store (key, value, updated_at)
                      VALUES ($1, $2, CURRENT_TIMESTAMP)
                      ON CONFLICT(key) DO UPDATE SET value = $2, updated_at = CURRENT_TIMESTAMP";
const SELECT: &str = "SELECT value FROM secure_store WHERE key = $1";
const DELETE: &str = "DELETE FROM secure_store WHERE key = $1";

pub async fn set(pool: &SqlitePool, key: &str, value: &str) -> Result<(), String> {
    if key.is_empty() {
        return Err("Secure store key must not be empty".to_string());
    }
    let sealed = secure_crypto::seal(value)?;
    sqlx::query(UPSERT)
        .bind(key)
        .bind(sealed)
        .execute(pool)
        .await
        .map_err(|_| "Failed to write secure store".to_string())?;
    Ok(())
}

pub async fn get(pool: &SqlitePool, key: &str) -> Result<Option<String>, String> {
    let row: Option<(String,)> = sqlx::query_as(SELECT)
        .bind(key)
        .fetch_optional(pool)
        .await
        .map_err(|_| "Failed to read secure store".to_string())?;

    let Some((stored,)) = row else {
        return Ok(None);
    };

    if let Some(encoded) = stored.strip_prefix(secure_crypto::ENVELOPE_PREFIX) {
        // Encrypted value: decryption failure is fatal, never treated as
        // plaintext (fail closed).
        return secure_crypto::open(encoded).map(Some);
    }

    // Legacy plaintext row: return it, then rewrite it encrypted. If the
    // rewrite fails we return an error instead of silently leaving a secret
    // exposed at rest.
    set(pool, key, &stored).await?;
    Ok(Some(stored))
}

pub async fn delete(pool: &SqlitePool, key: &str) -> Result<(), String> {
    sqlx::query(DELETE)
        .bind(key)
        .execute(pool)
        .await
        .map_err(|_| "Failed to delete from secure store".to_string())?;
    Ok(())
}

/// Serializes the cookie jar as JSON and stores it encrypted.
pub async fn save_cookie_jar(
    pool: &SqlitePool,
    cookies: &HashMap<String, String>,
) -> Result<(), String> {
    let json = serde_json::to_string(cookies)
        .map_err(|_| "Failed to serialize auth cookie jar".to_string())?;
    set(pool, COOKIE_JAR_KEY, &json).await
}

/// Loads and decrypts the cookie jar. A missing row means a fresh install.
pub async fn load_cookie_jar(pool: &SqlitePool) -> Result<HashMap<String, String>, String> {
    match get(pool, COOKIE_JAR_KEY).await? {
        None => Ok(HashMap::new()),
        Some(json) => serde_json::from_str(&json)
            .map_err(|_| "Stored auth cookie jar is corrupt".to_string()),
    }
}
