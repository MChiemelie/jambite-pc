"use client";

import {
  useCurrentQuestion,
  useQuestions,
  useSelectedSubject,
} from "@/stores/practice";
import type { Question } from "@/types";

/**
 * Narrow-selector composition shared by the practice UI. Every selector below
 * reads one primitive/object slice of the store, so components subscribing to
 * this hook only re-render when the bank, active subject or index changes.
 */
export function useCurrentQuestionData() {
  const questions = useQuestions();
  const selectedSubject = useSelectedSubject();
  const currentQuestion = useCurrentQuestion();

  const currentQuestionsData = questions[selectedSubject] ?? [];
  const currentQuestionData: Question | undefined =
    currentQuestionsData[currentQuestion];

  return { currentQuestionsData, currentQuestionData };
}
