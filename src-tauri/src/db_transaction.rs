//! Generic, all-or-nothing SQL batches for the Rust-owned SQLite pool.
//!
//! The TypeScript layer calls the `execute_transaction` Tauri command with an
//! ordered list of `{ sql, params }` objects. Every statement uses positional
//! `$1..$n` placeholders (the same binding style `secure_store` uses). The
//! whole batch runs inside one `pool.begin_with("BEGIN IMMEDIATE")` transaction
//! on a single pooled connection: any failure returns early and rolls back
//! everything that came before it. Taking the SQLite write lock up front means
//! concurrent writers wait (via the pool's `busy_timeout`) instead of failing
//! partway through the batch with `SQLITE_BUSY`.

use serde::Deserialize;
use serde_json::Value;
use sqlx::query::Query;
use sqlx::sqlite::{SqliteArguments, SqlitePool};
use sqlx::Sqlite;

/// One SQL statement plus its positional parameters.
#[derive(Debug, Deserialize)]
pub struct SqlStatement {
    pub sql: String,
    #[serde(default)]
    pub params: Vec<Value>,
}

/// Binds JSON scalars to SQLite using typed sqlx arguments.
///
/// Supported: `null`, `bool`, integer, float, string. Arrays and objects are
/// rejected with a clear error instead of being silently stringified.
fn build_query(statement: &SqlStatement) -> Result<Query<'_, Sqlite, SqliteArguments<'_>>, String> {
    let mut query = sqlx::query(&statement.sql);

    for (index, param) in statement.params.iter().enumerate() {
        let position = index + 1;
        query = match param {
            Value::Null => query.bind(Option::<i64>::None),
            // sqlx encodes bool as SQLite INTEGER 0/1.
            Value::Bool(value) => query.bind(*value),
            Value::Number(number) => {
                if let Some(value) = number.as_i64() {
                    query.bind(value)
                } else if let Some(value) = number.as_u64() {
                    if let Ok(signed) = i64::try_from(value) {
                        query.bind(signed)
                    } else {
                        return Err(format!(
                            "Parameter {position} is too large for SQLite"
                        ));
                    }
                } else if let Some(value) = number.as_f64() {
                    query.bind(value)
                } else {
                    return Err(format!(
                        "Parameter {position} contains an unsupported number"
                    ));
                }
            }
            Value::String(value) => query.bind(value.as_str()),
            Value::Array(_) | Value::Object(_) => {
                return Err(format!(
                    "Parameter {position} must be null, bool, integer, float or string; arrays and objects are not supported"
                ));
            }
        };
    }

    Ok(query)
}

/// Runs `statements` in order inside a single `BEGIN IMMEDIATE` transaction on
/// `pool`. The write lock is acquired before the first statement, so the whole
/// batch waits for any competing writer rather than failing mid-batch.
///
/// Commits on success; on any binding or execution failure the transaction is
/// explicitly rolled back before the error is returned, so no earlier
/// statement can be observed by another connection.
pub async fn execute_transaction(
    pool: &SqlitePool,
    statements: &[SqlStatement],
) -> Result<(), String> {
    let mut tx = pool
        .begin_with("BEGIN IMMEDIATE")
        .await
        .map_err(|e| format!("Failed to begin transaction: {e}"))?;

    for (index, statement) in statements.iter().enumerate() {
        let position = index + 1;
        let query = match build_query(statement) {
            Ok(query) => query,
            Err(error) => {
                let message = format!("Statement {position} has invalid parameters: {error}");
                let _ = tx.rollback().await;
                return Err(message);
            }
        };

        if let Err(error) = query.execute(&mut *tx).await {
            let message = format!("Statement {position} failed: {error}");
            let _ = tx.rollback().await;
            return Err(message);
        }
    }

    tx.commit()
        .await
        .map_err(|e| format!("Failed to commit transaction: {e}"))
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;
    use sqlx::sqlite::{SqliteConnectOptions, SqliteConnection};
    use sqlx::Connection;
    use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
    use std::sync::Arc;
    use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
    use tokio::runtime::Builder;
    use tokio::time::{sleep, timeout};

    static NEXT_ID: AtomicU64 = AtomicU64::new(0);

    fn test_runtime() -> tokio::runtime::Runtime {
        Builder::new_current_thread().enable_all().build().unwrap()
    }

    /// Creates a brand-new on-disk SQLite database in the system temp dir.
    /// The pool must be created and used on the SAME tokio runtime, otherwise
    /// sqlx connections created on a dropped runtime can stall forever.
    fn test_pool(runtime: &tokio::runtime::Runtime) -> (SqlitePool, std::path::PathBuf) {
        let nanos = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .unwrap()
            .as_nanos();
        let path = std::env::temp_dir().join(format!(
            "jambite-db-txn-{}-{}-{}.db",
            std::process::id(),
            nanos,
            NEXT_ID.fetch_add(1, Ordering::Relaxed)
        ));

        let options = SqliteConnectOptions::new()
            .filename(&path)
            .create_if_missing(true)
            .busy_timeout(Duration::from_millis(5000));

        let pool = runtime
            .block_on(SqlitePool::connect_with(options))
            .expect("failed to open temporary test database");
        (pool, path)
    }

    fn cleanup(
        runtime: &tokio::runtime::Runtime,
        pool: SqlitePool,
        path: std::path::PathBuf,
    ) {
        runtime.block_on(async {
            pool.close().await;
        });
        let _ = std::fs::remove_file(path);
    }

    fn statements(value: serde_json::Value) -> Vec<SqlStatement> {
        serde_json::from_value(value).expect("test payload must deserialize")
    }

    #[test]
    fn commits_all_statements_in_order() {
        let runtime = test_runtime();
        let (pool, path) = test_pool(&runtime);

        runtime.block_on(async {
            sqlx::query(
                "CREATE TABLE items (
                    id INTEGER PRIMARY KEY,
                    label TEXT NOT NULL,
                    flag INTEGER,
                    ratio REAL,
                    note TEXT
                 )",
            )
            .execute(&pool)
            .await
            .unwrap();

            // The payload shape is exactly what the TS stream sends under the
            // `statements` key of the `execute_transaction` invoke argument.
            let batch = statements(json!([
                {
                    "sql": "INSERT INTO items (id, label, flag, ratio, note) VALUES ($1, $2, $3, $4, $5)",
                    "params": [1, "first", true, 1.5, null]
                },
                {
                    "sql": "INSERT INTO items (id, label, flag, ratio, note) VALUES ($1, $2, $3, $4, $5)",
                    "params": [2, "second", false, 2.5, "kept"]
                }
            ]));

            execute_transaction(&pool, &batch)
                .await
                .expect("all statements should commit");

            let rows: Vec<(i64, String, i64, f64, Option<String>)> = sqlx::query_as(
                "SELECT id, label, flag, ratio, note FROM items ORDER BY id",
            )
            .fetch_all(&pool)
            .await
            .unwrap();

            assert_eq!(rows.len(), 2, "both statements must be visible");
            assert_eq!(rows[0], (1, "first".to_string(), 1, 1.5, None));
            assert_eq!(
                rows[1],
                (2, "second".to_string(), 0, 2.5, Some("kept".to_string()))
            );
        });

        cleanup(&runtime, pool, path);
    }

    #[test]
    fn failing_middle_statement_rolls_back_earlier_statements() {
        let runtime = test_runtime();
        let (pool, path) = test_pool(&runtime);

        runtime.block_on(async {
            sqlx::query("CREATE TABLE items (id INTEGER PRIMARY KEY, label TEXT NOT NULL)")
                .execute(&pool)
                .await
                .unwrap();

            let batch = statements(json!([
                { "sql": "INSERT INTO items (id, label) VALUES ($1, $2)", "params": [1, "committed then rolled back"] },
                { "sql": "INSERT INTO items (id, label) VALUES ($1, $2)", "params": [1, "duplicate primary key"] },
                { "sql": "INSERT INTO items (id, label) VALUES ($1, $2)", "params": [3, "never runs"] }
            ]));

            let error = execute_transaction(&pool, &batch)
                .await
                .expect_err("duplicate primary key must fail the transaction");
            assert!(error.contains("Statement 2 failed"), "unexpected error: {error}");

            let count: (i64,) = sqlx::query_as("SELECT COUNT(*) FROM items")
                .fetch_one(&pool)
                .await
                .unwrap();
            assert_eq!(count.0, 0, "no statement from the failed batch may survive");
        });

        cleanup(&runtime, pool, path);
    }

    /// Proves the lock is taken at BEGIN, not lazily at the first write: a
    /// separate connection owns the SQLite write lock while `execute_transaction`
    /// starts, so the batch must wait for that writer to commit before it can
    /// acquire `BEGIN IMMEDIATE` and commit its own rows.
    #[test]
    fn begin_immediate_waits_for_competing_writer_then_commits() {
        let runtime = test_runtime();
        let (pool, path) = test_pool(&runtime);

        runtime.block_on(async {
            sqlx::query("CREATE TABLE items (id INTEGER PRIMARY KEY, label TEXT NOT NULL)")
                .execute(&pool)
                .await
                .unwrap();

            // A second, independent connection to the same on-disk file.
            let holder_options = SqliteConnectOptions::new()
                .filename(&path)
                .busy_timeout(Duration::from_millis(5000));
            let mut holder = SqliteConnection::connect_with(&holder_options)
                .await
                .expect("failed to open competing connection");

            let lock_acquired = Arc::new(AtomicBool::new(false));
            let flag = Arc::clone(&lock_acquired);
            let hold = Duration::from_millis(500);
            let holder_task = tokio::spawn(async move {
                let mut tx = holder
                    .begin_with("BEGIN IMMEDIATE")
                    .await
                    .expect("competing writer should acquire the write lock");
                sqlx::query("INSERT INTO items (id, label) VALUES ($1, $2)")
                    .bind(99)
                    .bind("other writer")
                    .execute(&mut *tx)
                    .await
                    .expect("competing writer should be able to write");
                flag.store(true, Ordering::Release);
                sleep(hold).await;
                tx.commit()
                    .await
                    .expect("competing writer should release the write lock");
            });

            // Do not start the batch until the other connection actually owns
            // the lock; a plain sleep here would make the timing fragile.
            timeout(Duration::from_secs(2), async {
                while !lock_acquired.load(Ordering::Acquire) {
                    tokio::task::yield_now().await;
                }
            })
            .await
            .expect("competing writer did not acquire the lock in time");

            let batch = statements(json!([
                { "sql": "INSERT INTO items (id, label) VALUES ($1, $2)", "params": [1, "first"] },
                { "sql": "INSERT INTO items (id, label) VALUES ($1, $2)", "params": [2, "second"] },
                { "sql": "INSERT INTO items (id, label) VALUES ($1, $2)", "params": [3, "third"] }
            ]));

            let started = Instant::now();
            execute_transaction(&pool, &batch)
                .await
                .expect("batch must wait for the other writer and then commit");
            let elapsed = started.elapsed();
            holder_task.await.expect("competing writer task panicked");

            assert!(
                elapsed >= Duration::from_millis(200),
                "BEGIN IMMEDIATE should have waited on the other writer, elapsed {elapsed:?}"
            );
            assert!(
                elapsed < Duration::from_secs(5),
                "batch must finish inside the 5s busy_timeout, elapsed {elapsed:?}"
            );

            let rows: Vec<(i64, String)> =
                sqlx::query_as("SELECT id, label FROM items ORDER BY id")
                    .fetch_all(&pool)
                    .await
                    .unwrap();
            assert_eq!(rows.len(), 4, "the competing write and all three batch rows must be visible");
            assert_eq!(rows[0], (1, "first".to_string()));
            assert_eq!(rows[1], (2, "second".to_string()));
            assert_eq!(rows[2], (3, "third".to_string()));
            assert_eq!(rows[3], (99, "other writer".to_string()));
        });

        cleanup(&runtime, pool, path);
    }

    #[test]
    fn rejects_array_and_object_params() {
        let runtime = test_runtime();
        let (pool, path) = test_pool(&runtime);

        runtime.block_on(async {
            let batch = statements(json!([
                { "sql": "SELECT $1", "params": [[1, 2]] }
            ]));
            let error = execute_transaction(&pool, &batch)
                .await
                .expect_err("arrays are not valid scalar params");
            assert!(error.contains("arrays and objects are not supported"), "{error}");

            let batch = statements(json!([
                { "sql": "SELECT $1", "params": [{ "nested": true }] }
            ]));
            let error = execute_transaction(&pool, &batch)
                .await
                .expect_err("objects are not valid scalar params");
            assert!(error.contains("arrays and objects are not supported"), "{error}");
        });

        cleanup(&runtime, pool, path);
    }
}
