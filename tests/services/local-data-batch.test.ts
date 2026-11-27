import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/libraries/sqlite", () => ({
  sqlite: { getDB: vi.fn() },
  DATABASE_VERSION: 1,
  migrateDatabase: vi.fn(),
}));

import { sqlite } from "@/libraries/sqlite";
import {
  deleteUserData,
  getLocalUser,
  markPerformancesSynced,
  markPracticesSynced,
  saveLocalPerformances,
  saveLocalPractices,
  saveLocalUser,
} from "@/services/local-data";

const SCHEMA = `
CREATE TABLE users (
  userId TEXT PRIMARY KEY NOT NULL, email TEXT, fullname TEXT, birthday TEXT,
  phone TEXT, gender TEXT, location TEXT, subjects TEXT, trials INTEGER DEFAULT 0,
  currentStreak INTEGER DEFAULT 0, longestStreak INTEGER DEFAULT 0,
  lastPractice TEXT, ai INTEGER DEFAULT 0, synced INTEGER DEFAULT 0,
  lastUpdated TEXT, data TEXT
);
CREATE TABLE practices (
  id TEXT PRIMARY KEY NOT NULL, userId TEXT NOT NULL, timestamp TEXT NOT NULL,
  duration INTEGER DEFAULT 0, totalScore INTEGER DEFAULT 0,
  totalAttempts INTEGER DEFAULT 0, totalCorrect INTEGER DEFAULT 0,
  totalQuestions INTEGER DEFAULT 0, completed INTEGER DEFAULT 1, feedback TEXT,
  synced INTEGER DEFAULT 0, createdAt TEXT NOT NULL
);
CREATE TABLE performances (
  id TEXT PRIMARY KEY NOT NULL, userId TEXT NOT NULL, practiceId TEXT NOT NULL,
  subject TEXT NOT NULL, score INTEGER DEFAULT 0, correct INTEGER DEFAULT 0,
  attempts INTEGER DEFAULT 0, totalQuestions INTEGER DEFAULT 0,
  synced INTEGER DEFAULT 0, createdAt TEXT NOT NULL
);
CREATE TABLE activation_state (
  id INTEGER PRIMARY KEY CHECK (id = 1), productId TEXT NOT NULL,
  activationCode TEXT, activatedAt TEXT, expiresAt TEXT, appVersion TEXT,
  buildNumber TEXT, majorVersion INTEGER, isActivated INTEGER DEFAULT 0
);
`;

// node:sqlite binds `$1` by name; plugin-sql binds the same SQL by position.
const binds = (params: readonly unknown[]) =>
  Object.fromEntries(params.map((value, index) => [String(index + 1), value]));

class RealDB {
  readonly calls: string[] = [];
  constructor(readonly raw: DatabaseSync) {}

  async execute(sql: string, params: readonly unknown[] = []) {
    this.calls.push(sql);
    if (params.length) this.raw.prepare(sql).run(binds(params));
    else this.raw.exec(sql);
    return {};
  }

  async select<T>(sql: string, params: readonly unknown[] = []) {
    this.calls.push(sql);
    return this.raw.prepare(sql).all(binds(params)) as T;
  }
}

let raw: DatabaseSync;
let db: RealDB;

const practice = (id: string) => ({
  id,
  userId: "u1",
  timestamp: "2026-01-01T00:00:00Z",
  duration: 60,
  totalScore: 80,
  totalAttempts: 10,
  totalCorrect: 8,
  totalQuestions: 10,
  completed: true,
  synced: 0,
  createdAt: "2026-01-01T00:01:00Z",
});

const performance = (id: string, practiceId: string) => ({
  id,
  userId: "u1",
  practiceId,
  subject: "mathematics",
  score: 80,
  correct: 8,
  attempts: 10,
  totalQuestions: 10,
  synced: 0,
  createdAt: "2026-01-01T00:01:00Z",
});

beforeEach(() => {
  raw = new DatabaseSync(":memory:");
  raw.exec(SCHEMA);
  db = new RealDB(raw);
  vi.clearAllMocks();
  vi.mocked(sqlite.getDB).mockResolvedValue(db as never);
});

describe("batched local writes against real SQLite", () => {
  it("marks practices synced in one UPDATE, not one per id", async () => {
    await saveLocalPractices([practice("p1"), practice("p2"), practice("p3")]);
    db.calls.length = 0;

    await markPracticesSynced(["p1", "p2", "p3"], "u1");

    expect(
      db.calls.filter((sql) => sql.startsWith("UPDATE practices")),
    ).toHaveLength(1);
    expect(
      raw
        .prepare("SELECT id FROM practices WHERE synced = 1 ORDER BY id")
        .all(),
    ).toEqual([{ id: "p1" }, { id: "p2" }, { id: "p3" }]);
  });

  it("chunks very large id lists below SQLite's bind limit", async () => {
    const ids = Array.from({ length: 1001 }, (_, i) => `p${i}`);
    await saveLocalPractices(ids.map((id) => practice(id)));
    db.calls.length = 0;

    await markPracticesSynced(ids, "u1");

    expect(
      db.calls.filter((sql) => sql.startsWith("UPDATE practices")),
    ).toHaveLength(2);
    expect(
      raw.prepare("SELECT COUNT(*) AS n FROM practices WHERE synced = 0").get(),
    ).toEqual({ n: 0 });
  });

  it("inserts many performances in one multi-row statement", async () => {
    const rows = [
      performance("perf1", "p1"),
      performance("perf2", "p1"),
      performance("perf3", "p2"),
    ];
    await saveLocalPerformances(rows, true);

    expect(
      db.calls.filter((sql) =>
        sql.startsWith("INSERT OR REPLACE INTO performances"),
      ),
    ).toHaveLength(1);
    expect(
      raw
        .prepare("SELECT COUNT(*) AS n FROM performances WHERE synced = 1")
        .get(),
    ).toEqual({ n: 3 });
    expect(
      raw
        .prepare("SELECT id, createdAt FROM performances WHERE id = 'perf1'")
        .get(),
    ).toEqual({ id: "perf1", createdAt: "2026-01-01T00:01:00Z" });
  });

  it("marks performances synced in one UPDATE", async () => {
    await saveLocalPerformances([
      performance("perf1", "p1"),
      performance("perf2", "p2"),
    ]);
    db.calls.length = 0;

    await markPerformancesSynced(["perf1", "perf2"], "u1");

    expect(
      db.calls.filter((sql) => sql.startsWith("UPDATE performances")),
    ).toHaveLength(1);
    expect(
      raw
        .prepare("SELECT COUNT(*) AS n FROM performances WHERE synced = 0")
        .get(),
    ).toEqual({ n: 0 });
  });

  it("does not mark another user's rows synced", async () => {
    await saveLocalPractices([
      practice("p1"),
      { ...practice("p2"), userId: "u2" },
    ]);
    await saveLocalPerformances([
      performance("perf1", "p1"),
      { ...performance("perf2", "p2"), userId: "u2" },
    ]);

    await markPracticesSynced(["p1", "p2"], "u1");
    await markPerformancesSynced(["perf1", "perf2"], "u1");

    expect(
      raw.prepare("SELECT id, synced FROM practices ORDER BY id").all(),
    ).toEqual([
      { id: "p1", synced: 1 },
      { id: "p2", synced: 0 },
    ]);
    expect(
      raw.prepare("SELECT id, synced FROM performances ORDER BY id").all(),
    ).toEqual([
      { id: "perf1", synced: 1 },
      { id: "perf2", synced: 0 },
    ]);
  });

  it("keeps profile-only fields in the data JSON, not in columns", async () => {
    await saveLocalUser({
      id: "u1",
      userId: "u1",
      email: "a@b.c",
      fullname: "Ada Lovelace",
      firstname: "Ada",
      lastname: "Lovelace",
      tokens: 7,
      paid: true,
      paystackId: 99,
      trials: 4,
      currentStreak: 0,
      longestStreak: 0,
      subjects: ["mathematics"],
    } as never);

    const user = await getLocalUser("u1");
    expect(user?.firstname).toBe("Ada");
    expect(user?.lastname).toBe("Lovelace");
    expect(user?.tokens).toBe(7);
    expect(user?.paid).toBe(true);
    expect(user?.paystackId).toBe(99);
    expect(
      raw
        .prepare(
          "SELECT COUNT(*) AS n FROM pragma_table_info('users') WHERE name IN ('firstname','tokens','paystackId')",
        )
        .get(),
    ).toEqual({ n: 0 });
  });

  it("deletes user rows transactionally and keeps activation state", async () => {
    await saveLocalPractices([practice("p1")]);
    await saveLocalPerformances([performance("perf1", "p1")]);
    await saveLocalUser({
      id: "u1",
      userId: "u1",
      email: "a@b.c",
      fullname: "Ada",
      trials: 0,
      tokens: 0,
      currentStreak: 0,
      longestStreak: 0,
      subjects: [],
    });
    raw
      .prepare(
        "INSERT INTO activation_state (id, productId, isActivated) VALUES (1, ?, 1)",
      )
      .run("PROD");
    db.calls.length = 0;

    await deleteUserData("u1");

    expect(db.calls[0]).toContain("BEGIN");
    expect(db.calls.at(-1)).toContain("COMMIT");
    expect(raw.prepare("SELECT COUNT(*) AS n FROM users").get()).toEqual({
      n: 0,
    });
    expect(raw.prepare("SELECT COUNT(*) AS n FROM practices").get()).toEqual({
      n: 0,
    });
    expect(raw.prepare("SELECT COUNT(*) AS n FROM performances").get()).toEqual(
      { n: 0 },
    );
    expect(
      raw
        .prepare("SELECT isActivated FROM activation_state WHERE id = 1")
        .get(),
    ).toEqual({ isActivated: 1 });
  });
});
