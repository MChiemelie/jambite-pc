import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/libraries/sqlite", () => ({
  sqlite: {
    getDB: vi.fn(),
  },
  executeTransaction: vi.fn(),
}));

import { executeTransaction, sqlite } from "@/libraries/sqlite";
import {
  getPracticeById,
  postPerformance,
  postPractice,
  savePracticeBundle,
} from "@/services/practice";

describe("postPractice", () => {
  const mockDb = { execute: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    (sqlite.getDB as any).mockResolvedValue(mockDb);
  });

  it("inserts a practice record and returns it with id", async () => {
    const data = {
      userId: "user1",
      duration: 3600,
      totalScore: 80,
      totalQuestions: 10,
      totalCorrect: 8,
      totalAttempts: 10,
      timestamp: new Date().toISOString(),
    };
    const result = await postPractice(data, "prac123");
    expect(mockDb.execute).toHaveBeenCalledOnce();
    expect(result.id).toBe("prac123");
    expect(result.userId).toBe("user1");
  });

  it("throws if DB not initialized", async () => {
    (sqlite.getDB as any).mockResolvedValue(null);
    await expect(postPractice({} as any, "x")).rejects.toThrow(
      "DB not initialized",
    );
  });
});

describe("postPerformance", () => {
  const mockDb = { execute: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    (sqlite.getDB as any).mockResolvedValue(mockDb);
  });

  it("inserts a performance record", async () => {
    const data = {
      practiceId: "prac123",
      userId: "user1",
      subject: "math",
      score: 80,
      correct: 8,
      attempts: 10,
      totalQuestions: 10,
    };
    const result = await postPerformance(data);
    expect(mockDb.execute).toHaveBeenCalledOnce();
    expect(result.practiceId).toBe("prac123");
  });
});

describe("savePracticeBundle", () => {
  const schema = `
    CREATE TABLE users (userId TEXT PRIMARY KEY, email TEXT, fullname TEXT,
      birthday TEXT, phone TEXT, gender TEXT, location TEXT, subjects TEXT,
      currentStreak INTEGER, longestStreak INTEGER, lastPractice TEXT,
      ai INTEGER, synced INTEGER, lastUpdated TEXT, data TEXT);
    CREATE TABLE practices (id TEXT PRIMARY KEY, userId TEXT, timestamp TEXT,
      duration INTEGER, totalScore INTEGER, totalAttempts INTEGER,
      totalCorrect INTEGER, totalQuestions INTEGER, completed INTEGER,
      feedback TEXT, synced INTEGER, createdAt TEXT);
    CREATE TABLE performances (id TEXT PRIMARY KEY, userId TEXT, practiceId TEXT,
      subject TEXT, score INTEGER, correct INTEGER, attempts INTEGER,
      totalQuestions INTEGER, synced INTEGER, createdAt TEXT);
  `;

  function seededDb(): DatabaseSync {
    const dir = mkdtempSync(join(tmpdir(), "jambite-bundle-"));
    const raw = new DatabaseSync(join(dir, "test.db"));
    raw.exec(schema);
    return raw;
  }

  function apply(raw: DatabaseSync) {
    vi.mocked(executeTransaction).mockImplementation(async (batch: any) => {
      raw.exec("BEGIN IMMEDIATE");
      try {
        for (const { sql, params = [] } of batch) {
          raw.prepare(sql.replace(/\$\d+/g, "?")).run(...(params as unknown[]));
        }
        raw.exec("COMMIT");
      } catch (error) {
        raw.exec("ROLLBACK");
        throw error;
      }
    });
  }

  const input = {
    timestamp: "2026-01-01T10:00:00Z",
    duration: 600,
    userId: "u1",
    totalScore: 80,
    totalCorrect: 4,
    totalQuestions: 5,
    totalAttempts: 5,
    user: {
      id: "u1",
      userId: "u1",
      email: "a@b.c",
      currentStreak: 1,
      longestStreak: 2,
      subjects: ["math"],
    } as any,
    performances: [
      {
        subject: "math",
        score: 80,
        correct: 4,
        attempts: 5,
        totalQuestions: 5,
      },
    ],
  };

  beforeEach(() => {
    vi.clearAllMocks();
    (sqlite.getDB as any).mockResolvedValue({
      select: vi.fn().mockResolvedValue([]),
    });
    vi.mocked(executeTransaction).mockResolvedValue(undefined);
  });

  it("sends practice, performances and the streak in one batch", async () => {
    const raw = seededDb();
    apply(raw);

    const id = await savePracticeBundle(input);

    expect(executeTransaction).toHaveBeenCalledOnce();
    const batch = vi.mocked(executeTransaction).mock.calls[0][0] as any[];
    expect(batch).toHaveLength(3);
    expect(batch[0].sql).toContain("INSERT OR REPLACE INTO practices");
    expect(batch[1].sql).toContain("INSERT OR REPLACE INTO performances");
    expect(batch[2].sql).toContain("INSERT OR REPLACE INTO users");
    expect(
      raw.prepare("SELECT COUNT(*) AS n FROM practices WHERE id = ?").get(id),
    ).toEqual({ n: 1 });
    expect(
      raw
        .prepare("SELECT COUNT(*) AS n FROM performances WHERE practiceId = ?")
        .get(id),
    ).toEqual({ n: 1 });
    expect(
      raw
        .prepare("SELECT synced, currentStreak FROM users WHERE userId = 'u1'")
        .get(),
    ).toEqual({ synced: 0, currentStreak: 0 }); // streak recomputed from history
    raw.close();
  });

  it("propagates a failed batch instead of leaving a partial paper", async () => {
    vi.mocked(executeTransaction).mockRejectedValue(
      new Error("transaction failed"),
    );
    await expect(savePracticeBundle(input)).rejects.toThrow(
      "transaction failed",
    );
    expect(executeTransaction).toHaveBeenCalledOnce();
  });
});

describe("getPracticeById", () => {
  const mockDb = { select: vi.fn() };

  beforeEach(() => {
    vi.clearAllMocks();
    (sqlite.getDB as any).mockResolvedValue(mockDb);
  });

  it("returns the practice with normalized fields", async () => {
    mockDb.select.mockResolvedValue([
      {
        id: "p1",
        userId: "u1",
        duration: 3600,
        totalScore: 80,
        completed: 1,
        timestamp: "2024-01-01",
        createdAt: null,
      },
    ]);
    const result = await getPracticeById("p1");
    expect(result).not.toBeNull();
    expect(result.completed).toBe(true);
  });

  it("returns null when not found", async () => {
    mockDb.select.mockResolvedValue([]);
    const result = await getPracticeById("missing");
    expect(result).toBeNull();
  });
});
