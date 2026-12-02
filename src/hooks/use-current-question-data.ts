'use client';

import { useCurrentQuestion, useQuestions, useSelectedSubject } from '@/stores/practice';

import type { Question } from '@/types';

export function useCurrentQuestionData() {
  const questions = useQuestions();
  const selectedSubject = useSelectedSubject();
  const currentQuestion = useCurrentQuestion();

  const currentQuestionsData = questions[selectedSubject] ?? [];
  const currentQuestionData: Question | undefined = currentQuestionsData[currentQuestion];

  return { currentQuestionsData, currentQuestionData };
}