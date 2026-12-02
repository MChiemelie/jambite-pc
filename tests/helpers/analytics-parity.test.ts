import { describe, expect, it } from 'vitest';
import { computeMostPracticedSubject } from '@/helpers/analytics/most-practiced';
import { normalizePractice } from '@/helpers/analytics/normalize';
import { computePerformanceSubjects } from '@/helpers/analytics/performance';
import { computePracticeAggregates } from '@/helpers/analytics/practice';
import { getStreakMotivation, getStreakTier } from '@/helpers/streak-calc';

import type { Performance } from '@/types';

const performance = (subject: string, correct: number, attempts: number, totalQuestions: number, score: number): Performance => ({ userId: 'u1', correct, attempts, totalQuestions, subject, score, practiceId: 'p1', createdAt: '2026-11-01T00:00:00Z' });

describe('analytics parity — scores, averages and totals', () => {
  it('derives subject score from totals, not the stored score field', () => {
    const result = computePerformanceSubjects([performance('math', 8, 8, 10, 99), { ...performance('math', 2, 2, 10, 1), practiceId: 'p2' }]);
    expect(result.subjects).toHaveLength(1);
    expect(result.subjects[0].score).toBe(50);
    expect(result.subjects[0].totalCorrect).toBe(10);
    expect(result.subjects[0].totalAttempts).toBe(10);
    expect(result.totalCorrect).toBe(10);
    expect(result.totalAttempts).toBe(10);
  });

  it('counts at least as many attempts as correct answers', () => {
    const result = computePerformanceSubjects([performance('physics', 7, 0, 10, 70)]);
    expect(result.subjects[0].totalAttempts).toBe(7);
  });

  it('orders by score, then sessions, then correct answers', () => {
    const result = computePerformanceSubjects([performance('biology', 5, 5, 10, 0), performance('math', 8, 8, 10, 0), { ...performance('math', 2, 2, 10, 0), practiceId: 'p2' }]);
    expect(result.subjects.map((s) => s.subject)).toEqual(['math', 'biology']);
  });

  it('computes the same practice totals and duration data as mobile', () => {
    const practices = [
      { practiceId: 'p1', timestamp: '2026-11-01T00:00:00Z', duration: 60, totalAttempts: 10, totalQuestions: 20, totalCorrect: 7, totalScore: 70, completed: true, userId: 'u1', createdAt: '2026-11-01T00:00:00Z' },
      { practiceId: 'p2', timestamp: '2026-11-02T00:00:00Z', duration: 120, totalAttempts: 20, totalQuestions: 20, totalCorrect: 10, totalScore: 100, completed: true, userId: 'u1', createdAt: '2026-11-02T00:00:00Z' }
    ] as never;
    const result = computePracticeAggregates(practices);
    expect(result.practiceAnalytics.totalPractices).toBe(2);
    expect(result.practiceAnalytics.totalDuration).toBe(180);
    expect(result.practiceAnalytics.totalAttempts).toBe(30);
    expect(result.practiceAnalytics.totalCorrect).toBe(17);
    expect(result.practiceAnalytics.totalScore).toBe(170);
    expect(result.practiceAnalytics.totalIncorrect).toBe(13);
    expect(result.durationData.find((d) => d.metric === 'Average')).toMatchObject({ score: 85, duration: 90 });
  });

  it('counts the most practised subject from all performances', () => {
    expect(computeMostPracticedSubject([])).toEqual({ mostPracticedSubject: 'None', mostPracticedCount: 0 });
    expect(computeMostPracticedSubject([{ subject: 'Use of English' }, { subject: 'math' }, { subject: 'math' }])).toEqual({ mostPracticedSubject: 'math', mostPracticedCount: 2 });
  });

  it('normalizes completed and feedback the way mobile does', () => {
    const practice = normalizePractice({ completed: 1, feedback: '', createdAt: '2026-11-01' });
    expect(practice.completed).toBe(true);
    expect(practice.feedback).toBeNull();
  });
});

describe('streak copy parity', () => {
  it("uses mobile's uppercase tier names", () => {
    expect(getStreakTier(1).name).toBe('SPARK');
    expect(getStreakTier(7).name).toBe('FLAME');
    expect(getStreakTier(100).name).toBe('LEGENDARY');
    expect(getStreakTier(0).name).toBe('No Streak');
  });

  it("uses mobile's motivation strings", () => {
    expect(getStreakMotivation('completed', 0)).toBe("You're on fire!");
    expect(getStreakMotivation('at-risk', 0)).toBe('Keep the fire burning!');
    expect(getStreakMotivation('broken', 1)).toBe('A fresh start is a new opportunity!');
    expect(getStreakMotivation('none', 0)).toBe('Complete your first practice!');
  });
});