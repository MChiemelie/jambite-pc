import { calculateStreaksFromPractices } from "@/helpers/streak-calc";
import { type SQLDatabase, sqlite } from "@/libraries/sqlite";
import { bumpSyncEpoch } from "@/libraries/sync-epoch";
import type { User } from "@/types";

interface LocalPractice {
  id: string;
  userId: string;
  timestamp: string;
  duration: number;
  feedback?: string | null;
  completed: boolean;
  totalScore: number;
  totalAttempts: number;
  totalCorrect: number;
  totalQuestions: number;
  synced: number;
  createdAt: string;
}

interface LocalPerformance {
  id: string;
  userId: string;
  practiceId: string;
  subject: string;
  score: number;
  correct: number;
  attempts: number;
  totalQuestions: number;
  synced: number;
  createdAt: string;
}

interface ActivationState {
  id: number;
  productId: string;
  activationCode: string | null;
  activatedAt: string | null;
  isActivated: number;
  expiresAt: string | null;
  appVersion: string | null;
  buildNumber: string | null;
  majorVersion: number | null;
}

const USER_COLUMNS =
  "userId, email, fullname, birthday, phone, gender, location, subjects, trials, currentStreak, longestStreak, lastPractice, ai, synced, lastUpdated, data";
const PRACTICE_COLUMNS =
  "id, userId, timestamp, duration, totalScore, totalAttempts, totalCorrect, totalQuestions, completed, feedback, synced, createdAt";
const PERFORMANCE_COLUMNS =
  "id, userId, practiceId, subject, score, correct, attempts, totalQuestions, synced, createdAt";
const ACTIVATION_COLUMNS =
  "id, productId, activationCode, activatedAt, expiresAt, appVersion, buildNumber, majorVersion, isActivated";

const now = () => new Date().toISOString();

// SQLite's default bind-variable limit is 999; stay safely below it.
const MAX_BIND_VALUES = 900;

function chunk<T>(items: T[], size: number): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size)
    chunks.push(items.slice(i, i + size));
  return chunks;
}

function rowValues(columns: number, rows: number, offset = 1): string {
  return Array.from(
    { length: rows },
    (_, r) =>
      `(${Array.from({ length: columns }, (_, c) => `$${offset + r * columns + c}`).join(",")})`,
  ).join(",");
}

async function transaction<T>(
  db: SQLDatabase,
  work: () => Promise<T>,
): Promise<T> {
  await db.execute("BEGIN IMMEDIATE");
  try {
    const result = await work();
    await db.execute("COMMIT");
    return result;
  } catch (error) {
    await db.execute("ROLLBACK").catch(() => {});
    throw error;
  }
}

// ── Users ────────────────────────────────────────────────────────────────

function rowToUser(row: any): User {
  let subjects: string[] = [];
  try {
    const parsed = row.subjects ? JSON.parse(row.subjects) : null;
    if (Array.isArray(parsed)) subjects = parsed;
  } catch {
    subjects = [];
  }

  let data: Record<string, unknown> = {};
  try {
    if (row.data) data = JSON.parse(row.data);
  } catch {
    data = {};
  }

  return {
    id: row.userId,
    userId: row.userId,
    email: row.email ?? "",
    fullname: row.fullname ?? "",
    birthday: row.birthday ?? undefined,
    gender: row.gender ?? undefined,
    phone: row.phone ?? undefined,
    location: row.location ?? undefined,
    subjects,
    ai: !!row.ai,
    trials: row.trials ?? 0,
    tokens: (data as { tokens?: number }).tokens ?? 0,
    currentStreak: row.currentStreak ?? 0,
    longestStreak: row.longestStreak ?? 0,
    lastPractice: row.lastPractice ?? undefined,
    synced: !!row.synced,
    // firstname, lastname, paid, paystackId and tokens live in `data`, as on mobile.
    ...data,
  } as User;
}

export async function saveLocalUser(user: User, synced = true): Promise<void> {
  const db = await sqlite.getDB();
  if (!db) throw new Error("DB not initialized");

  const userId = user.userId || (user as any).id;
  if (!userId) throw new Error("User is missing an id");

  await db.execute(
    `INSERT OR REPLACE INTO users (${USER_COLUMNS}) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)`,
    [
      userId,
      user.email ?? null,
      user.fullname ?? null,
      user.birthday ?? null,
      user.phone ?? null,
      user.gender ?? null,
      user.location ?? null,
      JSON.stringify(user.subjects ?? []),
      user.trials ?? 0,
      user.currentStreak ?? 0,
      user.longestStreak ?? 0,
      user.lastPractice ?? null,
      user.ai ? 1 : 0,
      synced ? 1 : 0,
      now(),
      JSON.stringify({ ...user, userId }),
    ],
  );
}

export async function getLocalUser(userId: string): Promise<User | null> {
  const db = await sqlite.getDB();
  if (!db) return null;
  const rows = await db.select<any[]>(
    `SELECT ${USER_COLUMNS} FROM users WHERE userId = $1`,
    [userId],
  );
  return rows.length > 0 ? rowToUser(rows[0]) : null;
}

export async function getMostRecentLocalUser(): Promise<User | null> {
  const db = await sqlite.getDB();
  if (!db) return null;
  const rows = await db.select<any[]>(
    `SELECT ${USER_COLUMNS} FROM users ORDER BY lastUpdated DESC, fullname ASC LIMIT 1`,
  );
  return rows.length > 0 ? rowToUser(rows[0]) : null;
}

// ── Practices ────────────────────────────────────────────────────────────

export async function saveLocalPractices(
  practices: LocalPractice[],
  synced = false,
): Promise<void> {
  if (practices.length === 0) return;
  const db = await sqlite.getDB();
  if (!db) throw new Error("DB not initialized");

  const columns = 12;
  const batchSize = Math.floor(MAX_BIND_VALUES / columns);
  for (const batch of chunk(practices, batchSize)) {
    await db.execute(
      `INSERT OR REPLACE INTO practices (${PRACTICE_COLUMNS}) VALUES ${rowValues(columns, batch.length)}`,
      batch.flatMap((p) => [
        p.id,
        p.userId,
        p.timestamp,
        p.duration,
        p.totalScore,
        p.totalAttempts,
        p.totalCorrect,
        p.totalQuestions,
        p.completed ? 1 : 0,
        p.feedback ?? null,
        synced ? 1 : 0,
        p.createdAt ?? now(),
      ]),
    );
  }
}

export async function saveLocalPractice(
  practice: LocalPractice,
  synced = false,
): Promise<void> {
  await saveLocalPractices([practice], synced);
}

async function listLocalPractices(userId: string): Promise<LocalPractice[]> {
  const db = await sqlite.getDB();
  if (!db) return [];
  return db.select<any[]>(
    `SELECT ${PRACTICE_COLUMNS} FROM practices WHERE userId = $1 ORDER BY createdAt DESC`,
    [userId],
  );
}

export async function getUnsyncedPractices(
  userId: string,
): Promise<LocalPractice[]> {
  const db = await sqlite.getDB();
  if (!db) return [];
  return db.select<any[]>(
    `SELECT ${PRACTICE_COLUMNS} FROM practices WHERE userId = $1 AND synced = 0 ORDER BY createdAt ASC`,
    [userId],
  );
}

export async function markPracticesSynced(
  ids: string[],
  userId: string,
): Promise<void> {
  if (ids.length === 0) return;
  const db = await sqlite.getDB();
  if (!db) return;
  for (const batch of chunk(ids, MAX_BIND_VALUES - 1)) {
    await db.execute(
      `UPDATE practices SET synced = 1 WHERE userId = $1 AND id IN (${batch.map((_, i) => `$${i + 2}`).join(",")})`,
      [userId, ...batch],
    );
  }
}

// ── Performances ─────────────────────────────────────────────────────────

export async function saveLocalPerformances(
  performances: LocalPerformance[],
  synced = false,
): Promise<void> {
  if (performances.length === 0) return;
  const db = await sqlite.getDB();
  if (!db) throw new Error("DB not initialized");

  const columns = 10;
  const batchSize = Math.floor(MAX_BIND_VALUES / columns);
  for (const batch of chunk(performances, batchSize)) {
    await db.execute(
      `INSERT OR REPLACE INTO performances (${PERFORMANCE_COLUMNS}) VALUES ${rowValues(columns, batch.length)}`,
      batch.flatMap((p) => [
        p.id,
        p.userId,
        p.practiceId,
        p.subject,
        p.score,
        p.correct,
        p.attempts,
        p.totalQuestions,
        synced ? 1 : 0,
        p.createdAt ?? now(),
      ]),
    );
  }
}

export async function saveLocalPerformance(
  performance: LocalPerformance,
  synced = false,
): Promise<void> {
  await saveLocalPerformances([performance], synced);
}

export async function getUnsyncedPerformances(
  userId: string,
): Promise<LocalPerformance[]> {
  const db = await sqlite.getDB();
  if (!db) return [];
  return db.select<any[]>(
    `SELECT ${PERFORMANCE_COLUMNS} FROM performances WHERE userId = $1 AND synced = 0 ORDER BY createdAt ASC`,
    [userId],
  );
}

export async function markPerformancesSynced(
  ids: string[],
  userId: string,
): Promise<void> {
  if (ids.length === 0) return;
  const db = await sqlite.getDB();
  if (!db) return;
  for (const batch of chunk(ids, MAX_BIND_VALUES - 1)) {
    await db.execute(
      `UPDATE performances SET synced = 1 WHERE userId = $1 AND id IN (${batch.map((_, i) => `$${i + 2}`).join(",")})`,
      [userId, ...batch],
    );
  }
}

// ── Activation state ─────────────────────────────────────────────────────

export async function getActivationState(): Promise<ActivationState | null> {
  const db = await sqlite.getDB();
  if (!db) return null;
  const rows = await db.select<ActivationState[]>(
    `SELECT ${ACTIVATION_COLUMNS} FROM activation_state WHERE id = 1`,
  );
  return rows.length > 0 ? rows[0] : null;
}

export async function saveActivationState(
  state: ActivationState,
): Promise<void> {
  const db = await sqlite.getDB();
  if (!db) throw new Error("DB not initialized");

  await db.execute(
    `INSERT OR REPLACE INTO activation_state (${ACTIVATION_COLUMNS}) VALUES (1, $1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      state.productId,
      state.activationCode ?? null,
      state.activatedAt ?? null,
      state.expiresAt ?? null,
      state.appVersion ?? null,
      state.buildNumber ?? null,
      state.majorVersion ?? null,
      state.isActivated ? 1 : 0,
    ],
  );
}

// ── Streaks ──────────────────────────────────────────────────────────────

/** Recompute streaks from local practices; marks the user unsynced when changed. */
export async function syncLocalUserStreaks(userId: string): Promise<void> {
  const user = await getLocalUser(userId);
  if (!user) return;

  const practices = await listLocalPractices(userId);
  const { currentStreak, longestStreak, practiceDates } =
    calculateStreaksFromPractices(practices as any);

  const lastPractice = practiceDates[practiceDates.length - 1]
    ? new Date(practiceDates[practiceDates.length - 1]).toISOString()
    : (user.lastPractice ?? null);

  if (
    currentStreak === user.currentStreak &&
    longestStreak === user.longestStreak &&
    lastPractice === user.lastPractice
  ) {
    return;
  }

  await saveLocalUser(
    { ...user, currentStreak, longestStreak, lastPractice },
    false,
  );
}

// ── Account deletion ─────────────────────────────────────────────────────

/** Wipes every user-scoped row. Activation state is device-bound and kept. */
export async function deleteUserData(userId: string): Promise<void> {
  const db = await sqlite.getDB();
  if (!db) return;
  bumpSyncEpoch();
  await transaction(db, async () => {
    await db.execute("DELETE FROM practices WHERE userId = $1", [userId]);
    await db.execute("DELETE FROM performances WHERE userId = $1", [userId]);
    await db.execute("DELETE FROM users WHERE userId = $1", [userId]);
  });
}

// ── All local rows (device analytics) ───────────────────────────────────

export async function listAllLocalPractices(): Promise<LocalPractice[]> {
  const db = await sqlite.getDB();
  if (!db) return [];
  return db.select<any[]>(
    `SELECT ${PRACTICE_COLUMNS} FROM practices ORDER BY createdAt DESC`,
  );
}

export async function listAllLocalPerformances(): Promise<LocalPerformance[]> {
  const db = await sqlite.getDB();
  if (!db) return [];
  return db.select<any[]>(
    `SELECT ${PERFORMANCE_COLUMNS} FROM performances ORDER BY createdAt DESC`,
  );
}

export async function getLocalPracticeById(
  id: string,
): Promise<LocalPractice | null> {
  const db = await sqlite.getDB();
  if (!db) return null;
  const rows = await db.select<any[]>(
    `SELECT ${PRACTICE_COLUMNS} FROM practices WHERE id = $1`,
    [id],
  );
  return rows.length > 0 ? (rows[0] as LocalPractice) : null;
}

export async function getLocalPerformancesByPracticeId(
  practiceId: string,
): Promise<LocalPerformance[]> {
  const db = await sqlite.getDB();
  if (!db) return [];
  return db.select<any[]>(
    `SELECT ${PERFORMANCE_COLUMNS} FROM performances WHERE practiceId = $1`,
    [practiceId],
  );
}
