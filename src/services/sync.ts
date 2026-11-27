import { getSessionAccount } from "@/libraries/auth";
import {
  bumpSyncEpoch,
  isSyncEpochCurrent,
  syncEpoch,
} from "@/libraries/sync-epoch";
import { syncPull, syncPush, updateUserProfile } from "@/libraries/web-api";
import {
  getLocalUser,
  getUnsyncedPerformances,
  getUnsyncedPractices,
  markPerformancesSynced,
  markPracticesSynced,
  saveLocalPerformances,
  saveLocalPractices,
  saveLocalUser,
  syncLocalUserStreaks,
} from "@/services/local-data";

const LAST_SYNC_KEY = "jambite/last-sync";
// Keep a small overlap on the server-provided watermark. Server timestamps can
// share a millisecond, so re-reading a few rows is safe: every write upserts.
const WATERMARK_OVERLAP_MS = 1_000;

type Row = Record<string, any>;

interface PullResult {
  practices: Row[];
  performances: Row[];
}

interface LocalPractice {
  id: string;
  userId: string;
  timestamp: string;
  duration: number;
  feedback: string | null;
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

// ── Mapping (local shape ↔ web API shape) ────────────────────────────────

function mapPulledPractice(raw: Row): LocalPractice {
  return {
    id: String(raw.practiceId ?? raw.id),
    userId: String(raw.userId),
    timestamp: String(
      raw.timestamp ?? raw.createdAt ?? new Date().toISOString(),
    ),
    duration: Number(raw.duration ?? 0),
    feedback: raw.feedback ?? null,
    completed: Boolean(raw.completed),
    totalScore: Number(raw.totalScore ?? 0),
    totalAttempts: Number(raw.totalAttempts ?? 0),
    totalCorrect: Number(raw.totalCorrect ?? 0),
    totalQuestions: Number(raw.totalQuestions ?? 0),
    synced: 1,
    createdAt: String(
      raw.createdAt ?? raw.timestamp ?? new Date().toISOString(),
    ),
  };
}

function mapPulledPerformance(raw: Row): LocalPerformance {
  return {
    id: String(raw.performanceId ?? raw.id),
    userId: String(raw.userId),
    practiceId: String(raw.practiceId),
    subject: String(raw.subject),
    score: Number(raw.score ?? 0),
    correct: Number(raw.correct ?? 0),
    attempts: Number(raw.attempts ?? 0),
    totalQuestions: Number(raw.totalQuestions ?? 0),
    synced: 1,
    createdAt: String(raw.createdAt ?? new Date().toISOString()),
  };
}

function mapPracticeToPush(practice: LocalPractice) {
  return {
    practiceId: practice.id,
    userId: practice.userId,
    timestamp: practice.timestamp || practice.createdAt,
    duration: practice.duration,
    feedback: practice.feedback ?? null,
    completed: Boolean(practice.completed),
    totalScore: practice.totalScore,
    totalAttempts: practice.totalAttempts,
    totalCorrect: practice.totalCorrect,
    totalQuestions: practice.totalQuestions,
    createdAt: practice.createdAt,
  };
}

function mapPerformanceToPush(performance: LocalPerformance) {
  return {
    performanceId: performance.id,
    userId: performance.userId,
    practiceId: performance.practiceId,
    subject: performance.subject,
    score: performance.score,
    correct: performance.correct,
    attempts: performance.attempts,
    totalQuestions: performance.totalQuestions,
    createdAt: performance.createdAt,
  };
}

/** Push one practice + its performances; the server upserts the whole bundle atomically. */
async function pushBundle(
  practice: LocalPractice,
  performances: LocalPerformance[],
): Promise<boolean> {
  for (let attempt = 0; attempt < 3; attempt++) {
    const ok = await syncPush({
      practice: mapPracticeToPush(practice),
      performances: performances.map(mapPerformanceToPush),
    });
    if (ok) return true;
    await new Promise((resolve) => setTimeout(resolve, 500 * (attempt + 1)));
  }
  return false;
}

// ── Watermark ────────────────────────────────────────────────────────────

function readWatermark(): string | null {
  try {
    return localStorage.getItem(LAST_SYNC_KEY);
  } catch {
    return null;
  }
}

function writeWatermark(value: string): void {
  try {
    localStorage.setItem(LAST_SYNC_KEY, value);
  } catch {
    // Storage unavailable — a later pull simply re-reads a few rows.
  }
}

/**
 * Derive the next watermark from the server's own `updatedAt` values, never
 * from the client clock: client/server skew could otherwise skip rows.
 * An empty pull leaves the watermark untouched (safest — no clock guess).
 */
function nextWatermark(pulled: PullResult): string | null {
  const times = [...pulled.practices, ...pulled.performances]
    .map((row) => Date.parse(String(row.updatedAt ?? "")))
    .filter((value) => Number.isFinite(value));
  if (times.length === 0) return null;
  return new Date(Math.max(...times) - WATERMARK_OVERLAP_MS).toISOString();
}

/** Clear the stored pull watermark without touching a running sync. */
export function clearSyncWatermark(): void {
  try {
    localStorage.removeItem(LAST_SYNC_KEY);
  } catch {
    // ignore
  }
}

// ── Cancellation and in-flight guard ─────────────────────────────────────

let inFlight: Promise<boolean> | null = null;
let pending = false;
let lastSyncedUserId: string | null = null;

/** Cancel any running sync and forget the user it was syncing for. */
export function resetSyncState(): void {
  bumpSyncEpoch();
  lastSyncedUserId = null;
  pending = false;
  clearSyncWatermark();
}

/**
 * Concurrent callers share one run. A trigger arriving mid-run sets a single
 * pending flag; when the run settles exactly one trailing run is started.
 */
export function syncData(): Promise<boolean> {
  if (inFlight) {
    pending = true;
    return inFlight;
  }
  const run = runSync().finally(() => {
    inFlight = null;
    if (pending) {
      pending = false;
      void syncData();
    }
  });
  inFlight = run;
  return run;
}

// ── Main flow: pull once, then push ──────────────────────────────────────

async function runSync(): Promise<boolean> {
  if (typeof navigator !== "undefined" && !navigator.onLine) return false;

  const sessionUser = await getSessionAccount();
  if (!sessionUser) return false;
  const userId = String(sessionUser.id);

  // A different signed-in user must never inherit the previous user's
  // watermark, queued run, or in-flight writes.
  if (lastSyncedUserId && lastSyncedUserId !== userId) {
    resetSyncState();
  }
  lastSyncedUserId = userId;

  const epoch = syncEpoch();
  const alive = () => isSyncEpochCurrent(epoch);
  if (!alive()) return false;

  try {
    // ── PULL (web → local) ──────────────────────────────────────────────
    const pulled = await syncPull(readWatermark());
    if (!alive()) return false;

    let pulledSomething = false;
    if (pulled) {
      await saveLocalPractices(pulled.practices.map(mapPulledPractice), true);
      await saveLocalPerformances(
        pulled.performances.map(mapPulledPerformance),
        true,
      );
      if (!alive()) return false;
      pulledSomething =
        pulled.practices.length > 0 || pulled.performances.length > 0;
      // Advance only after hydration succeeded; use server time, not local time.
      const watermark = nextWatermark(pulled);
      if (watermark) writeWatermark(watermark);
    }

    // ── PUSH (local → web) ──────────────────────────────────────────────
    const [unsyncedPractices, unsyncedPerformances] = await Promise.all([
      getUnsyncedPractices(userId),
      getUnsyncedPerformances(userId),
    ]);
    if (!alive()) return false;

    const perfByPractice = new Map<string, LocalPerformance[]>();
    for (const perf of unsyncedPerformances as LocalPerformance[]) {
      const list = perfByPractice.get(perf.practiceId) ?? [];
      list.push(perf);
      perfByPractice.set(perf.practiceId, list);
    }

    const syncedPracticeIds: string[] = [];
    const syncedPerformanceIds: string[] = [];
    let pushedSomething = false;

    for (const practice of unsyncedPractices as LocalPractice[]) {
      if (!alive()) return false;
      const perfs = perfByPractice.get(practice.id) ?? [];
      // Whether or not this bundle succeeds, these performances belong to a
      // known practice. Never re-push them as orphan skeletons on failure;
      // wait for the full bundle on a later sync.
      perfByPractice.delete(practice.id);
      if (await pushBundle(practice, perfs)) {
        syncedPracticeIds.push(practice.id);
        syncedPerformanceIds.push(...perfs.map((p) => p.id));
        pushedSomething = true;
      }
    }

    // Orphan performances: push with a complete skeleton practice so the
    // server's `new Date(timestamp)` and numeric columns stay valid.
    for (const [practiceId, perfs] of perfByPractice.entries()) {
      if (!alive()) return false;
      const skeleton: LocalPractice = {
        id: practiceId,
        userId,
        timestamp: new Date().toISOString(),
        duration: 0,
        feedback: null,
        completed: false,
        totalScore: 0,
        totalAttempts: 0,
        totalCorrect: 0,
        totalQuestions: 0,
        synced: 1,
        createdAt: new Date().toISOString(),
      };
      if (await pushBundle(skeleton, perfs)) {
        syncedPerformanceIds.push(...perfs.map((p) => p.id));
        pushedSomething = true;
      }
    }

    if (!alive()) return false;
    if (syncedPracticeIds.length) {
      await markPracticesSynced(syncedPracticeIds, userId);
    }
    if (syncedPerformanceIds.length) {
      await markPerformancesSynced(syncedPerformanceIds, userId);
    }

    // ── Streaks ─────────────────────────────────────────────────────────
    await syncLocalUserStreaks(userId);
    if (!alive()) return false;

    // ── Profile push (only when local profile changed) ──────────────────
    const user = await getLocalUser(userId);
    if (user && !user.synced && alive()) {
      const ok = await updateUserProfile({
        fullname: user.fullname,
        firstname: user.firstname,
        lastname: user.lastname,
        birthday: user.birthday,
        gender: user.gender,
        phone: user.phone,
        location: user.location,
        subjects: user.subjects,
      });
      if (ok && alive()) {
        await saveLocalUser(user, true);
        pushedSomething = true;
      }
    }

    return pushedSomething || pulledSomething;
  } catch (error) {
    console.error("Sync failed:", error);
    return false;
  }
}
