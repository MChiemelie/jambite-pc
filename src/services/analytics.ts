import {
  listAllLocalPerformances,
  listAllLocalPractices,
} from "@/services/local-data";
import type { Performance, Practice } from "@/types";

export const getPractices = async (): Promise<Practice[]> => {
  try {
    const rows = await listAllLocalPractices();
    return rows.map((p) => ({
      practiceId: p.id,
      userId: p.userId,
      timestamp: p.timestamp,
      duration: p.duration,
      feedback: p.feedback,
      completed: !!p.completed,
      totalScore: p.totalScore,
      totalAttempts: p.totalAttempts,
      totalCorrect: p.totalCorrect,
      totalQuestions: p.totalQuestions,
      createdAt: p.timestamp || p.createdAt,
    }));
  } catch (error) {
    console.error("Failed to fetch practices:", error);
    return [];
  }
};

export const getPerformances = async (): Promise<Performance[]> => {
  try {
    const rows = await listAllLocalPerformances();
    return rows.map((p) => ({
      performanceId: p.id,
      userId: p.userId,
      practiceId: p.practiceId,
      subject: p.subject,
      correct: p.correct,
      attempts: p.attempts,
      totalQuestions: p.totalQuestions,
      score: p.score,
      createdAt: p.createdAt || new Date().toISOString(),
    }));
  } catch (error) {
    console.error("Failed to fetch performances:", error);
    return [];
  }
};
