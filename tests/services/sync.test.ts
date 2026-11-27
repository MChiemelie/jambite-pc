import { DatabaseSync } from "node:sqlite";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/libraries/sqlite", () => ({ sqlite: { getDB: vi.fn() } }));
vi.mock("@/libraries/auth", () => ({ getSessionAccount: vi.fn() }));
vi.mock("@/libraries/web-api", () => ({
  syncPull: vi.fn(),
  syncPush: vi.fn(),
  updateUserProfile: vi.fn(),
}));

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

const binds = (params: readonly unknown[]) =>
  Object.fromEntries(params.map((value, index) => [String(index + 1), value]));

class RealDB {
  constructor(readonly raw: DatabaseSync) {}

  async execute(sql: string, params: readonly unknown[] = []) {
    if (params.length) this.raw.prepare(sql).run(binds(params));
    else this.raw.exec(sql);
    return {};
  }

  async select<T>(sql: string, params: readonly unknown[] = []) {
    return this.raw.prepare(sql).all(binds(params)) as T;
  }
}

const TS = "2026-01-01T00:00:00Z";

async function fresh() {
  vi.resetModules();
  vi.resetAllMocks();
  const { sqlite } = await import("@/libraries/sqlite");
  vi.mocked(sqlite.getDB).mockResolvedValue(db as never);
  const sync = await import("@/services/sync");
  const auth = await import("@/libraries/auth");
  const api = await import("@/libraries/web-api");
  const local = await import("@/services/local-data");
  return { ...sync, ...auth, ...api, ...local };
}

let raw: DatabaseSync;
let db: RealDB;

function insertUser(userId: string, fullname: string, synced = 0) {
  raw
    .prepare(
      "INSERT OR REPLACE INTO users (userId, fullname, synced, subjects, data) VALUES (?, ?, ?, ?, ?)",
    )
    .run(userId, fullname, synced, "[]", "{}");
}

function insertPractice(id: string, userId = "u1", synced = 0) {
  raw
    .prepare(
      `INSERT OR REPLACE INTO practices
       (id, userId, timestamp, duration, totalScore, totalAttempts, totalCorrect,
        totalQuestions, completed, feedback, synced, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, userId, TS, 60, 80, 10, 8, 10, 1, null, synced, TS);
}

function insertPerformance(
  id: string,
  practiceId: string,
  userId = "u1",
  synced = 0,
) {
  raw
    .prepare(
      `INSERT OR REPLACE INTO performances
       (id, userId, practiceId, subject, score, correct, attempts, totalQuestions,
        synced, createdAt)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(id, userId, practiceId, "mathematics", 80, 8, 10, 10, synced, TS);
}

function syncedOf(table: string, id: string): number {
  return (
    raw.prepare(`SELECT synced FROM ${table} WHERE id = ?`).get(id) as any
  )?.synced;
}

async function waitFor(predicate: () => boolean, timeout = 2_000) {
  const start = Date.now();
  while (!predicate()) {
    if (Date.now() - start > timeout) throw new Error("waitFor timed out");
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
}

beforeEach(() => {
  raw = new DatabaseSync(":memory:");
  raw.exec(SCHEMA);
  db = new RealDB(raw);
  localStorage.clear();
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: true,
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  Object.defineProperty(navigator, "onLine", {
    configurable: true,
    value: true,
  });
});

describe("PC sync", () => {
  it("pulls once before pushing and does not double-pull", async () => {
    const { syncData, getSessionAccount, syncPull, syncPush } = await fresh();
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u1" } as any);
    const order: string[] = [];
    vi.mocked(syncPull).mockImplementation(async () => {
      order.push("pull");
      return { practices: [], performances: [] };
    });
    vi.mocked(syncPush).mockImplementation(async () => {
      order.push("push");
      return true;
    });
    insertPractice("p1");
    insertPerformance("perf1", "p1");

    expect(await syncData()).toBe(true);

    expect(order).toEqual(["pull", "push"]);
    expect(syncPull).toHaveBeenCalledTimes(1);
    expect(syncedOf("practices", "p1")).toBe(1);
    expect(syncedOf("performances", "perf1")).toBe(1);
  });

  it("queues exactly one trailing run when a trigger arrives mid-sync", async () => {
    const { syncData, getSessionAccount, syncPull, syncPush } = await fresh();
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u1" } as any);
    let release!: (value: unknown) => void;
    const firstPull = new Promise((resolve) => {
      release = resolve;
    });
    vi.mocked(syncPull)
      .mockImplementationOnce(() => firstPull as any)
      .mockResolvedValue({ practices: [], performances: [] } as any);
    vi.mocked(syncPush).mockResolvedValue(true);
    insertPractice("p1");

    const first = syncData();
    await waitFor(() => syncPull.mock.calls.length === 1);
    const second = syncData();

    expect(second).toBe(first);
    expect(syncPull).toHaveBeenCalledTimes(1);

    release({ practices: [], performances: [] });
    await first;
    await waitFor(() => syncPull.mock.calls.length === 2);
    await new Promise((resolve) => setTimeout(resolve, 30));

    expect(syncPull).toHaveBeenCalledTimes(2);
  });

  it("keeps failed bundles unsynced while confirming successful ones", async () => {
    const { syncData, getSessionAccount, syncPull, syncPush } = await fresh();
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(syncPull).mockResolvedValue({ practices: [], performances: [] });
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((cb: () => void) => {
      cb();
      return 0;
    }) as any);
    vi.mocked(syncPush).mockImplementation(async (params: any) => {
      return params.practice.practiceId === "p1";
    });
    insertPractice("p1");
    insertPerformance("perf1", "p1");
    insertPractice("p2");
    insertPerformance("perf2", "p2");

    await syncData();

    expect(syncedOf("practices", "p1")).toBe(1);
    expect(syncedOf("performances", "perf1")).toBe(1);
    expect(syncedOf("practices", "p2")).toBe(0);
    expect(syncedOf("performances", "perf2")).toBe(0);
    expect(syncPush).toHaveBeenCalledTimes(4); // p1 once, p2 three attempts
  });

  it("retries a rejected push three times and leaves the row unsynced (no 409 path)", async () => {
    const { syncData, getSessionAccount, syncPull, syncPush } = await fresh();
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(syncPull).mockResolvedValue({ practices: [], performances: [] });
    vi.spyOn(globalThis, "setTimeout").mockImplementation(((cb: () => void) => {
      cb();
      return 0;
    }) as any);
    vi.mocked(syncPush).mockResolvedValue(false);
    insertPractice("p1");

    await syncData();

    expect(syncPush).toHaveBeenCalledTimes(3);
    expect(syncedOf("practices", "p1")).toBe(0);
  });

  it("does not call the network while offline", async () => {
    const { syncData, getSessionAccount, syncPull, syncPush } = await fresh();
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u1" } as any);
    Object.defineProperty(navigator, "onLine", {
      configurable: true,
      value: false,
    });

    expect(await syncData()).toBe(false);
    expect(syncPull).not.toHaveBeenCalled();
    expect(syncPush).not.toHaveBeenCalled();
  });

  it("does not mark the local user synced when the profile push fails", async () => {
    const {
      syncData,
      getSessionAccount,
      syncPull,
      syncPush,
      updateUserProfile,
    } = await fresh();
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(syncPull).mockResolvedValue({ practices: [], performances: [] });
    vi.mocked(syncPush).mockResolvedValue(true);
    vi.mocked(updateUserProfile).mockResolvedValue(false);
    insertUser("u1", "Ada", 0);

    await syncData();

    expect(updateUserProfile).toHaveBeenCalled();
    expect(
      (
        raw
          .prepare("SELECT synced FROM users WHERE userId = ?")
          .get("u1") as any
      ).synced,
    ).toBe(0);
  });

  it("uses server time for the watermark and keeps it on an empty pull", async () => {
    const { syncData, getSessionAccount, syncPull, syncPush } = await fresh();
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(syncPull)
      .mockResolvedValueOnce({
        practices: [
          {
            id: "remote-p1",
            practiceId: "remote-p1",
            userId: "u1",
            timestamp: "2026-06-01T00:00:00Z",
            updatedAt: "2026-06-01T00:00:00Z",
            createdAt: "2026-06-01T00:00:00Z",
          },
        ],
        performances: [],
      })
      .mockResolvedValue({ practices: [], performances: [] });
    vi.mocked(syncPush).mockResolvedValue(true);

    await syncData();
    const watermark = localStorage.getItem("jambite/last-sync");
    expect(watermark).toBe("2026-05-31T23:59:59.000Z");

    await syncData();
    expect(localStorage.getItem("jambite/last-sync")).toBe(watermark);
  });

  it("does not advance the watermark when hydration fails", async () => {
    const { syncData, getSessionAccount, syncPull } = await fresh();
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(syncPull).mockResolvedValue({
      practices: null,
      performances: [],
    } as any);

    expect(await syncData()).toBe(false);
    expect(localStorage.getItem("jambite/last-sync")).toBeNull();
  });

  it("clears the watermark and does not leak rows on a user switch", async () => {
    const {
      syncData,
      getSessionAccount,
      syncPull,
      syncPush,
      updateUserProfile,
    } = await fresh();
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u1" } as any);
    vi.mocked(syncPull)
      .mockResolvedValueOnce({
        practices: [
          {
            id: "remote-p1",
            practiceId: "remote-p1",
            userId: "u1",
            timestamp: "2026-06-01T00:00:00Z",
            updatedAt: "2026-06-01T00:00:00Z",
            createdAt: "2026-06-01T00:00:00Z",
          },
        ],
        performances: [],
      })
      .mockResolvedValue({ practices: [], performances: [] });
    vi.mocked(syncPush).mockResolvedValue(true);
    vi.mocked(updateUserProfile).mockResolvedValue(true);
    insertUser("u1", "Old User", 0);

    await syncData();
    expect(localStorage.getItem("jambite/last-sync")).not.toBeNull();
    const pushCallsAfterFirst = vi.mocked(syncPush).mock.calls.length;
    const profileCallsAfterFirst =
      vi.mocked(updateUserProfile).mock.calls.length;

    // Same device, different signed-in user; old local rows remain unsynced.
    insertPractice("local-u1", "u1", 0);
    insertUser("u1", "Old User", 0);
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u2" } as any);

    await syncData();

    expect(localStorage.getItem("jambite/last-sync")).toBeNull();
    expect(syncPull.mock.calls[1][0]).toBeNull();
    expect(
      vi
        .mocked(syncPush)
        .mock.calls.slice(pushCallsAfterFirst)
        .some((call: any) => call[0].practice.userId === "u1"),
    ).toBe(false);
    expect(
      vi
        .mocked(updateUserProfile)
        .mock.calls.slice(profileCallsAfterFirst)
        .some((call: any) => call[0].fullname === "Old User"),
    ).toBe(false);
    expect(syncedOf("practices", "local-u1")).toBe(0);
  });

  it("cancels a running sync when deleteUserData wipes the account", async () => {
    const { syncData, getSessionAccount, syncPull, syncPush, deleteUserData } =
      await fresh();
    vi.mocked(getSessionAccount).mockResolvedValue({ id: "u1" } as any);
    let release!: (value: unknown) => void;
    const firstPull = new Promise((resolve) => {
      release = resolve;
    });
    vi.mocked(syncPull).mockImplementation(() => firstPull as any);
    vi.mocked(syncPush).mockResolvedValue(true);
    insertPractice("p1");

    const run = syncData();
    await waitFor(() => syncPull.mock.calls.length === 1);
    await deleteUserData("u1");
    release({
      practices: [
        {
          id: "remote-p1",
          practiceId: "remote-p1",
          userId: "u1",
          timestamp: "2026-06-01T00:00:00Z",
          updatedAt: "2026-06-01T00:00:00Z",
          createdAt: "2026-06-01T00:00:00Z",
        },
      ],
      performances: [],
    });

    expect(await run).toBe(false);
    expect(syncPush).not.toHaveBeenCalled();
    expect(raw.prepare("SELECT COUNT(*) AS n FROM practices").get()).toEqual({
      n: 0,
    });
  });
});
