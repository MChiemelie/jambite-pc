import type { Performance, PerformanceAnalytics } from '@/types';

export function computePerformanceSubjects(performances: Performance[]): PerformanceAnalytics {
  const subjectMap = new Map<string, { totalQuestions: number; totalAttempts: number; totalCorrect: number; sessions: number }>();

  for (const performance of performances) {
    const subject = performance.subject || 'Unknown';
    const existing = subjectMap.get(subject) ?? { totalQuestions: 0, totalAttempts: 0, totalCorrect: 0, sessions: 0 };

    existing.totalQuestions += Math.max(0, performance.totalQuestions || 0);
    existing.totalAttempts += Math.max(Math.max(0, performance.attempts || 0), Math.max(0, performance.correct || 0));
    existing.totalCorrect += Math.max(0, performance.correct || 0);
    existing.sessions += 1;

    subjectMap.set(subject, existing);
  }

  const subjects = Array.from(subjectMap.entries())
    .map(([subject, value]) => ({
      subject,
      totalQuestions: value.totalQuestions,
      totalAttempts: value.totalAttempts,
      totalCorrect: value.totalCorrect,
      score: value.totalQuestions > 0 ? Math.round((value.totalCorrect / value.totalQuestions) * 100) : value.totalAttempts > 0 ? Math.round((value.totalCorrect / value.totalAttempts) * 100) : 0,
      sessions: value.sessions
    }))
    .sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      if (right.sessions !== left.sessions) return right.sessions - left.sessions;
      return right.totalCorrect - left.totalCorrect;
    });

  return { totalCorrect: subjects.reduce((sum, item) => sum + item.totalCorrect, 0), totalAttempts: subjects.reduce((sum, item) => sum + item.totalAttempts, 0), subjects };
}