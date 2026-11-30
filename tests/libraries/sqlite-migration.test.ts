import { copyFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { invoke } from "@tauri-apps/api/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  DATABASE_VERSION,
  type MigrationHooks,
  migrateDatabase,
  SCHEMA_STATEMENTS,
  type SQLDatabase,
} from "@/libraries/sqlite";

/**
 * Applies the exact batch the Rust command receives to the same single
 * connection used by these tests. `$1..$n` are rewritten to positional `?`
 * binds; BEGIN/COMMIT/ROLLBACK live here only because node:sqlite is a single
 * connection. Rust owns them in production.
 */
function applyTransactionBatch(
  raw: DatabaseSync,
  statements: Array<{ sql: string; params?: readonly unknown[] }>,
  failOn?: (sql: string) => boolean,
) {
  raw.exec("BEGIN IMMEDIATE");
  try {
    for (const { sql, params = [] } of statements) {
      if (failOn?.(sql)) throw new Error("injected failure");
      const positional = sql.replace(/\$\d+/g, "?");
      if (params.length) raw.prepare(positional).run(...params);
      else raw.exec(sql);
    }
    raw.exec("COMMIT");
  } catch (error) {
    raw.exec("ROLLBACK");
    throw error;
  }
}

class NodeDB implements SQLDatabase {
  constructor(
    readonly raw: DatabaseSync,
    private readonly failOn?: (sql: string) => boolean,
  ) {
    // The TS layer now routes all schema writes through the Rust command.
    vi.mocked(invoke).mockImplementation(async (command, args: any) => {
      if (command === "execute_transaction") {
        applyTransactionBatch(raw, args.statements ?? [], failOn);
      }
      return undefined;
    });
  }

  async execute(sql: string, params: readonly unknown[] = []) {
    if (this.failOn?.(sql)) throw new Error("injected failure");
    if (params.length) this.raw.prepare(sql).run(...params);
    else this.raw.exec(sql);
    return {};
  }

  async select<T>(sql: string, params: readonly unknown[] = []) {
    return this.raw.prepare(sql).all(...params) as T;
  }

  async close() {
    this.raw.close();
    return true;
  }
}

const LEGACY_SCHEMA = `
CREATE TABLE users (
  userId TEXT PRIMARY KEY, email TEXT, firstname TEXT, lastname TEXT,
  fullname TEXT, birthday TEXT, gender TEXT, phone TEXT, location TEXT,
  subjects TEXT, ai INTEGER DEFAULT 0,
  currentStreak INTEGER DEFAULT 0, longestStreak INTEGER DEFAULT 0,
  lastPractice TEXT, synced INTEGER DEFAULT 1,
  data TEXT, lastUpdated TEXT
);
CREATE TABLE practices (
  id TEXT PRIMARY KEY, userId TEXT NOT NULL, timestamp TEXT NOT NULL,
  duration INTEGER NOT NULL, feedback TEXT, completed INTEGER DEFAULT 1,
  totalScore INTEGER NOT NULL, totalAttempts INTEGER NOT NULL,
  totalCorrect INTEGER NOT NULL, totalQuestions INTEGER NOT NULL,
  synced INTEGER DEFAULT 0, created_at TEXT
);
CREATE TABLE performances (
  id TEXT PRIMARY KEY, userId TEXT NOT NULL, practiceId TEXT NOT NULL,
  subject TEXT NOT NULL, score INTEGER NOT NULL, correct INTEGER NOT NULL,
  attempts INTEGER NOT NULL, totalQuestions INTEGER NOT NULL,
  synced INTEGER DEFAULT 0, created_at TEXT
);
CREATE TABLE activation_state (
  id INTEGER PRIMARY KEY CHECK (id = 1), productId TEXT NOT NULL,
  activationCode TEXT, activatedAt TEXT, isActivated INTEGER DEFAULT 0,
  expiresAt TEXT, appVersion TEXT, buildNumber TEXT, majorVersion INTEGER
);
CREATE TABLE secure_store (key TEXT PRIMARY KEY, value TEXT NOT NULL, updated_at TEXT);
CREATE INDEX idx_practices_user_created ON practices(userId, created_at);
CREATE INDEX idx_performances_user_created ON performances(userId, created_at);
CREATE INDEX idx_practices_user_synced ON practices(userId, synced);
CREATE INDEX idx_performances_user_synced ON performances(userId, synced);
`;

let dir: string;
let dbPath: string;
let backupPath: string;

function makeHooks(): MigrationHooks {
  return {
    backup: async () => copyFileSync(dbPath, backupPath),
    restore: async () => copyFileSync(backupPath, dbPath),
  };
}

function open(): DatabaseSync {
  return new DatabaseSync(dbPath);
}

function tableColumns(raw: DatabaseSync, table: string): string[] {
  return (
    raw.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>
  ).map((row) => row.name);
}

function seedLegacy(raw: DatabaseSync) {
  raw.exec(LEGACY_SCHEMA);
  raw
    .prepare(`INSERT INTO users
    (userId, email, firstname, lastname, fullname, birthday, gender, phone,
     location, subjects, ai, currentStreak, longestStreak,
     lastPractice, synced, data, lastUpdated)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      "u1",
      "a@b.c",
      "Ada",
      "Lovelace",
      "Ada Lovelace",
      "1815-12-10",
      "female",
      null,
      "London",
      "mathematics",
      1,
      3,
      5,
      "2026-01-01",
      0,
      '{"firstname":"Ada"}',
      "2026-01-02",
    );
  raw
    .prepare(`INSERT INTO practices
    (id, userId, timestamp, duration, feedback, completed, totalScore,
     totalAttempts, totalCorrect, totalQuestions, synced, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      "p1",
      "u1",
      "2026-01-01T10:00:00Z",
      60,
      null,
      1,
      80,
      10,
      8,
      10,
      0,
      "2026-01-01T10:05:00Z",
    );
  raw
    .prepare(`INSERT INTO practices
    (id, userId, timestamp, duration, completed, totalScore,
     totalAttempts, totalCorrect, totalQuestions, synced, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      "p2",
      "u1",
      "2026-01-02T10:00:00Z",
      90,
      1,
      90,
      10,
      9,
      10,
      1,
      "2026-01-02T10:05:00Z",
    );
  raw
    .prepare(`INSERT INTO performances
    (id, userId, practiceId, subject, score, correct, attempts,
     totalQuestions, synced, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      "perf1",
      "u1",
      "p1",
      "mathematics",
      80,
      8,
      10,
      10,
      0,
      "2026-01-01T10:05:00Z",
    );
  raw
    .prepare(`INSERT INTO activation_state
    (id, productId, activationCode, activatedAt, isActivated, expiresAt,
     appVersion, buildNumber, majorVersion)
    VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(
      "ABCD-EFGH-IJKL-MNOP",
      "CODE-1",
      "2026-01-01",
      1,
      "2027-01-01",
      "2026.1.0",
      "1",
      2026,
    );
  raw
    .prepare("INSERT INTO secure_store (key, value) VALUES (?, ?)")
    .run("jwt", "secret-value");
}

beforeEach(() => {
  vi.mocked(invoke).mockReset();
  dir = mkdtempSync(join(tmpdir(), "jambite-migration-"));
  dbPath = join(dir, "jambite.db");
  backupPath = join(dir, "jambite.db.bak");
  const raw = open();
  seedLegacy(raw);
  raw.close();
});

afterEach(() => {
  // Temp dirs are small; leave cleanup to the OS scratch pruning.
});

describe("migrateDatabase", () => {
  it("upgrades an old DB in place without losing data", async () => {
    const raw = open();
    await migrateDatabase(new NodeDB(raw), makeHooks());

    expect(tableColumns(raw, "users")).toEqual([
      "userId",
      "email",
      "fullname",
      "birthday",
      "phone",
      "gender",
      "location",
      "subjects",
      "currentStreak",
      "longestStreak",
      "lastPractice",
      "ai",
      "synced",
      "lastUpdated",
      "data",
    ]);
    expect(tableColumns(raw, "practices")).toContain("createdAt");
    expect(tableColumns(raw, "practices")).not.toContain("created_at");
    expect(tableColumns(raw, "performances")).toContain("createdAt");
    expect(tableColumns(raw, "activation_state")).toEqual([
      "id",
      "productId",
      "activationCode",
      "activatedAt",
      "expiresAt",
      "appVersion",
      "buildNumber",
      "majorVersion",
      "isActivated",
    ]);
    expect(
      (
        raw.prepare("PRAGMA user_version").all() as Array<{
          user_version: number;
        }>
      )[0].user_version,
    ).toBe(DATABASE_VERSION);

    // All rows survive, including the unsynced ones.
    expect(raw.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({
      n: 1,
    });
    expect(
      raw.prepare("SELECT synced, data FROM users WHERE userId = 'u1'").get(),
    ).toEqual({ synced: 0, data: '{"firstname":"Ada"}' });
    expect(
      raw
        .prepare("SELECT id, synced, createdAt FROM practices ORDER BY id")
        .all(),
    ).toEqual([
      { id: "p1", synced: 0, createdAt: "2026-01-01T10:05:00Z" },
      { id: "p2", synced: 1, createdAt: "2026-01-02T10:05:00Z" },
    ]);
    expect(raw.prepare("SELECT id, synced FROM performances").get()).toEqual({
      id: "perf1",
      synced: 0,
    });
    expect(
      raw.prepare("SELECT productId, isActivated FROM activation_state").get(),
    ).toEqual({ productId: "ABCD-EFGH-IJKL-MNOP", isActivated: 1 });
    expect(
      raw.prepare("SELECT value FROM secure_store WHERE key = 'jwt'").get(),
    ).toEqual({ value: "secret-value" });

    // Index names and DESC ordering match mobile.
    const indexSql = raw
      .prepare(
        "SELECT sql FROM sqlite_master WHERE type = 'index' AND name LIKE 'idx_%'",
      )
      .all() as Array<{ sql: string }>;
    expect(indexSql.map((row) => row.sql)).toEqual([
      expect.stringContaining("createdAt DESC"),
      expect.stringContaining("createdAt DESC"),
      expect.stringContaining("idx_practices_synced"),
      expect.stringContaining("idx_performances_synced"),
    ]);
    expect(SCHEMA_STATEMENTS).toHaveLength(8);
    expect(
      SCHEMA_STATEMENTS.every((sql) => !sql.includes("secure_store")),
    ).toBe(true);
    raw.close();
  });

  it("is idempotent on a second run", async () => {
    const first = open();
    await migrateDatabase(new NodeDB(first), makeHooks());
    first.close();

    const second = open();
    await migrateDatabase(new NodeDB(second), makeHooks());
    expect(second.prepare("SELECT COUNT(*) AS n FROM practices").get()).toEqual(
      { n: 2 },
    );
    expect(
      second
        .prepare("SELECT name FROM sqlite_master WHERE name LIKE '%_legacy'")
        .all(),
    ).toEqual([]);
    second.close();
  });

  it("restores the backup when migration fails", async () => {
    const db = new NodeDB(open(), (sql) =>
      sql.includes("DROP TABLE users_legacy"),
    );
    await expect(migrateDatabase(db, makeHooks())).rejects.toThrow(
      "injected failure",
    );

    const raw = open();
    expect(tableColumns(raw, "users")).toContain("firstname");
    expect(tableColumns(raw, "practices")).toContain("created_at");
    expect(
      raw.prepare("SELECT COUNT(*) AS n FROM practices WHERE synced = 0").get(),
    ).toEqual({ n: 1 });
    expect(
      raw.prepare("SELECT value FROM secure_store WHERE key = 'jwt'").get(),
    ).toEqual({ value: "secret-value" });
    expect(
      (
        raw.prepare("PRAGMA user_version").all() as Array<{
          user_version: number;
        }>
      )[0].user_version,
    ).toBe(0);
    raw.close();
  });

  it("creates the canonical schema on a fresh DB", async () => {
    dbPath = join(dir, "fresh.db");
    backupPath = join(dir, "fresh.db.bak");
    const raw = open();
    await migrateDatabase(new NodeDB(raw), makeHooks());
    expect(tableColumns(raw, "users")).toContain("data");
    expect(
      raw
        .prepare("SELECT name FROM sqlite_master WHERE name = 'secure_store'")
        .all(),
    ).toEqual([]);
    raw.close();
  });
});
