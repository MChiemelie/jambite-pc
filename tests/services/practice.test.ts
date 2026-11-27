import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/libraries/sqlite", () => ({
  sqlite: {
    getDB: vi.fn(),
  },
}));

import { sqlite } from "@/libraries/sqlite";
import {
  getPracticeById,
  postPerformance,
  postPractice,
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
