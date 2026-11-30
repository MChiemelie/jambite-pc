import { calculateStreaksFromPractices } from "@/helpers/streak-calc";
import {
  executeTransaction,
  type TransactionStatement,
} from "@/libraries/sqlite";
import { getPractices } from "@/services/analytics";
import {
  getLocalPerformancesByPracticeId,
  getLocalPracticeById,
  saveLocalPerformance,
  saveLocalPractice,
} from "@/services/local-data";
import type { User } from "@/types";

const generateId = () => crypto.randomUUID();

interface PracticeData {
  userId: string;
  duration: number;
  totalScore: number;
  totalQuestions: number;
  totalCorrect: number;
  totalAttempts: number;
  timestamp: string;
}

interface PerformanceData {
  practiceId: string;
  userId: string;
  subject: string;
  score: number;
  correct: number;
  attempts: number;
  totalQuestions: number;
}

const USER_COLUMNS =
  "userId, email, fullname, birthday, phone, gender, location, subjects, currentStreak, longestStreak, lastPractice, ai, synced, lastUpdated, data";
const PRACTICE_COLUMNS =
  "id, userId, timestamp, duration, totalScore, totalAttempts, totalCorrect, totalQuestions, completed, feedback, synced, createdAt";
const PERFORMANCE_COLUMNS =
  "id, userId, practiceId, subject, score, correct, attempts, totalQuestions, synced, createdAt";

interface PracticeBundleInput extends PracticeData {
  user: User;
  performances: Omit<PerformanceData, "practiceId" | "userId">[];
}

/**
 * Persist a completed paper atomically: practice row, every subject
 * performance and the device-local streak update all commit together, or none
 * of them do. Rust owns BEGIN/COMMIT/ROLLBACK for the whole batch.
 */
export async function savePracticeBundle(
  input: PracticeBundleInput,
): Promise<string> {
  const practiceId = generateId();
  const createdAt = input.timestamp;
  const previousPractices = await getPractices();
  const streaks = calculateStreaksFromPractices(previousPractices as any);
  const updatedUser: User = {
    ...input.user,
    currentStreak: streaks.currentStreak,
    longestStreak: streaks.longestStreak,
    lastPractice: new Date().toISOString(),
  };
  const userId = input.user.userId || (input.user as any).id;
  if (!userId) throw new Error("User is missing an id");

  const statements: TransactionStatement[] = [
    {
      sql: `INSERT OR REPLACE INTO practices (${PRACTICE_COLUMNS}) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
      params: [
        practiceId,
        userId,
        input.timestamp,
        input.duration,
        input.totalScore,
        input.totalAttempts,
        input.totalCorrect,
        input.totalQuestions,
        1,
        null,
        0,
        createdAt,
      ],
    },
    ...input.performances.map((p) => ({
      sql: `INSERT OR REPLACE INTO performances (${PERFORMANCE_COLUMNS}) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      params: [
        generateId(),
        userId,
        practiceId,
        p.subject,
        p.score,
        p.correct,
        p.attempts,
        p.totalQuestions,
        0,
        createdAt,
      ],
    })),
    {
      sql: `INSERT OR REPLACE INTO users (${USER_COLUMNS}) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      params: [
        userId,
        updatedUser.email ?? null,
        updatedUser.fullname ?? null,
        updatedUser.birthday ?? null,
        updatedUser.phone ?? null,
        updatedUser.gender ?? null,
        updatedUser.location ?? null,
        JSON.stringify(updatedUser.subjects ?? []),
        updatedUser.currentStreak ?? 0,
        updatedUser.longestStreak ?? 0,
        updatedUser.lastPractice ?? null,
        updatedUser.ai ? 1 : 0,
        0,
        new Date().toISOString(),
        JSON.stringify({ ...updatedUser, userId }),
      ],
    },
  ];

  await executeTransaction(statements);
  return practiceId;
}

/** Save a completed practice locally (unsynced). */
export const postPractice = async (data: PracticeData, id: string) => {
  await saveLocalPractice(
    {
      id,
      userId: data.userId,
      timestamp: data.timestamp,
      duration: data.duration,
      feedback: null,
      completed: true,
      totalScore: data.totalScore,
      totalAttempts: data.totalAttempts,
      totalCorrect: data.totalCorrect,
      totalQuestions: data.totalQuestions,
      synced: 0,
      createdAt: data.timestamp,
    },
    false,
  );
  return { id, ...data };
};

/** Save one subject performance locally (unsynced). */
export const postPerformance = async (data: PerformanceData) => {
  const id = generateId();
  await saveLocalPerformance(
    {
      id,
      userId: data.userId,
      practiceId: data.practiceId,
      subject: data.subject,
      score: data.score,
      correct: data.correct,
      attempts: data.attempts,
      totalQuestions: data.totalQuestions,
      synced: 0,
      createdAt: new Date().toISOString(),
    },
    false,
  );
  return { id, ...data };
};

export const getPracticeById = async (id: string): Promise<any | null> => {
  try {
    const practice = await getLocalPracticeById(id);
    if (!practice) return null;
    return {
      ...practice,
      timestamp: practice.timestamp || practice.createdAt,
      completed: !!practice.completed,
    };
  } catch (error) {
    console.error("Failed to fetch practice by ID:", error);
    return null;
  }
};

export const getPracticePerformances = async (
  practiceId: string,
): Promise<any[]> => {
  try {
    return await getLocalPerformancesByPracticeId(practiceId);
  } catch (error) {
    console.error("Failed to fetch practice performances:", error);
    return [];
  }
};
