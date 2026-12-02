import type { MostPracticedSubjectResult } from '@/types';

export function computeMostPracticedSubject(performances: Array<{ subject: string }>): MostPracticedSubjectResult {
  const counts = new Map<string, number>();
  for (const performance of performances) {
    const key = performance.subject || 'Unknown';
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }

  let subject = 'None';
  let count = 0;
  for (const [currentSubject, currentCount] of counts.entries()) {
    if (currentCount > count) {
      subject = currentSubject;
      count = currentCount;
    }
  }

  return { mostPracticedSubject: subject, mostPracticedCount: count };
}