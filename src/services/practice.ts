import {
  getLocalPerformancesByPracticeId,
  getLocalPracticeById,
  saveLocalPerformance,
  saveLocalPerformances,
  saveLocalPractice,
} from "@/services/local-data";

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

/** Save a batch of subject performances locally in one write. */
export const postPerformances = async (items: PerformanceData[]) => {
  const rows = items.map((data) => ({
    id: generateId(),
    userId: data.userId,
    practiceId: data.practiceId,
    subject: data.subject,
    score: data.score,
    correct: data.correct,
    attempts: data.attempts,
    totalQuestions: data.totalQuestions,
    synced: 0,
    createdAt: new Date().toISOString(),
  }));
  await saveLocalPerformances(rows, false);
  return rows;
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
