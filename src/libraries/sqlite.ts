import { invoke } from "@tauri-apps/api/core";
import Database from "@tauri-apps/plugin-sql";

const DB_NAME = "jambite.db";

/** Bump when the canonical local schema below changes. */
export const DATABASE_VERSION = 1;

/** Minimal surface shared by plugin-sql and the real SQLite used in tests. */
export interface SQLDatabase {
  execute(query: string, bindValues?: readonly unknown[]): Promise<unknown>;
  select<T>(query: string, bindValues?: readonly unknown[]): Promise<T>;
  close?(): Promise<boolean>;
}

export interface MigrationHooks {
  backup(): Promise<void>;
  restore(): Promise<void>;
}

// ── Canonical schema (mirrors mobile's libraries/database.ts verbatim) ────
// `secure_store` is deliberately absent: Rust owns that PC-only table.
const CREATE_ACTIVATION_STATE = `CREATE TABLE IF NOT EXISTS activation_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  productId TEXT NOT NULL,
  activationCode TEXT,
  activatedAt TEXT,
  expiresAt TEXT,
  appVersion TEXT,
  buildNumber TEXT,
  majorVersion INTEGER,
  isActivated INTEGER DEFAULT 0
)`;

const CREATE_USERS = `CREATE TABLE IF NOT EXISTS users (
  userId TEXT PRIMARY KEY NOT NULL,
  email TEXT,
  fullname TEXT,
  birthday TEXT,
  phone TEXT,
  gender TEXT,
  location TEXT,
  subjects TEXT,
  trials INTEGER DEFAULT 0,
  currentStreak INTEGER DEFAULT 0,
  longestStreak INTEGER DEFAULT 0,
  lastPractice TEXT,
  ai INTEGER DEFAULT 0,
  synced INTEGER DEFAULT 0,
  lastUpdated TEXT,
  data TEXT
)`;

const CREATE_PRACTICES = `CREATE TABLE IF NOT EXISTS practices (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL,
  timestamp TEXT NOT NULL,
  duration INTEGER DEFAULT 0,
  totalScore INTEGER DEFAULT 0,
  totalAttempts INTEGER DEFAULT 0,
  totalCorrect INTEGER DEFAULT 0,
  totalQuestions INTEGER DEFAULT 0,
  completed INTEGER DEFAULT 1,
  feedback TEXT,
  synced INTEGER DEFAULT 0,
  createdAt TEXT NOT NULL
)`;

const CREATE_PERFORMANCES = `CREATE TABLE IF NOT EXISTS performances (
  id TEXT PRIMARY KEY NOT NULL,
  userId TEXT NOT NULL,
  practiceId TEXT NOT NULL,
  subject TEXT NOT NULL,
  score INTEGER DEFAULT 0,
  correct INTEGER DEFAULT 0,
  attempts INTEGER DEFAULT 0,
  totalQuestions INTEGER DEFAULT 0,
  synced INTEGER DEFAULT 0,
  createdAt TEXT NOT NULL
)`;

const CREATE_INDEXES = [
  "CREATE INDEX IF NOT EXISTS idx_practices_user_created ON practices(userId, createdAt DESC)",
  "CREATE INDEX IF NOT EXISTS idx_performances_user_created ON performances(userId, createdAt DESC)",
  "CREATE INDEX IF NOT EXISTS idx_practices_synced ON practices(userId, synced)",
  "CREATE INDEX IF NOT EXISTS idx_performances_synced ON performances(userId, synced)",
];

/** The single source of truth for the local schema. */
export const SCHEMA_STATEMENTS = [
  CREATE_ACTIVATION_STATE,
  CREATE_USERS,
  CREATE_PRACTICES,
  CREATE_PERFORMANCES,
  ...CREATE_INDEXES,
];

// Indexes from the old PC schema; names are shared with the new ones.
const LEGACY_INDEXES = [
  "idx_practices_user_created",
  "idx_performances_user_created",
  "idx_practices_user_synced",
  "idx_performances_user_synced",
];

// ── Migration ────────────────────────────────────────────────────────────
// SQLite cannot ALTER a column's type, nullability or default; those need a
// table rebuild (https://sqlite.org/lang_altertable.html §7). Every rebuild
// copies every row, including unsynced ones, inside one transaction.

async function columnsOf(db: SQLDatabase, table: string): Promise<string[]> {
  const rows = await db.select<Array<{ name: string }>>(
    `PRAGMA table_info(${table})`,
  );
  return rows.map((row) => row.name);
}

async function rebuildTable(
  db: SQLDatabase,
  table: string,
  createSql: string,
  copySql: string,
  isLegacy: (columns: string[]) => boolean,
): Promise<void> {
  const columns = await columnsOf(db, table);
  if (columns.length === 0) {
    await db.execute(createSql);
    return;
  }
  if (!isLegacy(columns)) return;

  await db.execute(`ALTER TABLE ${table} RENAME TO ${table}_legacy`);
  await db.execute(createSql);
  await db.execute(copySql);
  await db.execute(`DROP TABLE ${table}_legacy`);
}

const CANONICAL_ACTIVATION_COLUMNS = [
  "id",
  "productId",
  "activationCode",
  "activatedAt",
  "expiresAt",
  "appVersion",
  "buildNumber",
  "majorVersion",
  "isActivated",
];

async function setPragmas(db: SQLDatabase): Promise<void> {
  await db.execute("PRAGMA journal_mode = WAL");
  await db.execute("PRAGMA foreign_keys = ON");
}

/** Migrate any local DB to the canonical schema. Safe to call repeatedly. */
export async function migrateDatabase(
  db: SQLDatabase,
  hooks: MigrationHooks,
): Promise<void> {
  const versionRows = await db.select<Array<{ user_version: number }>>(
    "PRAGMA user_version",
  );
  const version = versionRows[0]?.user_version ?? 0;

  if (version >= DATABASE_VERSION) {
    await setPragmas(db);
    return;
  }

  // Backup before the first write, including the WAL mode change.
  await hooks.backup();
  await setPragmas(db);
  await db.execute("BEGIN IMMEDIATE");

  try {
    await rebuildTable(
      db,
      "users",
      CREATE_USERS,
      `INSERT INTO users (
        userId, email, fullname, birthday, phone, gender, location, subjects,
        trials, currentStreak, longestStreak, lastPractice, ai, synced,
        lastUpdated, data
      ) SELECT
        userId, email, fullname, birthday, phone, gender, location, subjects,
        COALESCE(trials, 0), COALESCE(currentStreak, 0),
        COALESCE(longestStreak, 0), lastPractice, COALESCE(ai, 0),
        COALESCE(synced, 0), lastUpdated, data
      FROM users_legacy`,
      (columns) => columns.includes("firstname"),
    );

    await rebuildTable(
      db,
      "practices",
      CREATE_PRACTICES,
      `INSERT INTO practices (
        id, userId, timestamp, duration, totalScore, totalAttempts,
        totalCorrect, totalQuestions, completed, feedback, synced, createdAt
      ) SELECT
        id, userId, timestamp, COALESCE(duration, 0), COALESCE(totalScore, 0),
        COALESCE(totalAttempts, 0), COALESCE(totalCorrect, 0),
        COALESCE(totalQuestions, 0), COALESCE(completed, 1), feedback,
        COALESCE(synced, 0), COALESCE(created_at, timestamp)
      FROM practices_legacy`,
      (columns) => columns.includes("created_at"),
    );

    await rebuildTable(
      db,
      "performances",
      CREATE_PERFORMANCES,
      `INSERT INTO performances (
        id, userId, practiceId, subject, score, correct, attempts,
        totalQuestions, synced, createdAt
      ) SELECT
        id, userId, practiceId, subject, COALESCE(score, 0),
        COALESCE(correct, 0), COALESCE(attempts, 0),
        COALESCE(totalQuestions, 0), COALESCE(synced, 0),
        COALESCE(created_at, datetime('now'))
      FROM performances_legacy`,
      (columns) => columns.includes("created_at"),
    );

    await rebuildTable(
      db,
      "activation_state",
      CREATE_ACTIVATION_STATE,
      `INSERT INTO activation_state (
        id, productId, activationCode, activatedAt, expiresAt, appVersion,
        buildNumber, majorVersion, isActivated
      ) SELECT
        id, productId, activationCode, activatedAt, expiresAt, appVersion,
        buildNumber, majorVersion, COALESCE(isActivated, 0)
      FROM activation_state_legacy`,
      (columns) =>
        columns.length !== CANONICAL_ACTIVATION_COLUMNS.length ||
        columns.some(
          (name, index) => name !== CANONICAL_ACTIVATION_COLUMNS[index],
        ),
    );

    for (const index of LEGACY_INDEXES) {
      await db.execute(`DROP INDEX IF EXISTS ${index}`);
    }
    for (const statement of SCHEMA_STATEMENTS) {
      await db.execute(statement);
    }
    await db.execute(`PRAGMA user_version = ${DATABASE_VERSION}`);
    await db.execute("COMMIT");
  } catch (error) {
    await db.execute("ROLLBACK").catch(() => {});
    await db.close?.().catch(() => {});
    await hooks.restore();
    throw error;
  }
}

// ── Connection owner ─────────────────────────────────────────────────────

class SQLiteDB {
  private db: Database | null = null;
  private initPromise: Promise<Database> | null = null;

  public async getDB(): Promise<Database> {
    if (this.db) return this.db;
    if (!this.initPromise) {
      this.initPromise = this.init();
    }
    return this.initPromise;
  }

  private async init(): Promise<Database> {
    try {
      const db = await Database.load(`sqlite:${DB_NAME}`);
      this.db = db;
      await migrateDatabase(db as unknown as SQLDatabase, {
        backup: async () => {
          await invoke("backup_database");
        },
        restore: async () => {
          await invoke("restore_database_backup");
        },
      });
      return db;
    } catch (error) {
      console.error("Failed to initialize database:", error);
      this.db = null;
      this.initPromise = null;
      throw error;
    }
  }
}

export const sqlite = new SQLiteDB();
