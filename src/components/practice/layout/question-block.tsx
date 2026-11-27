"use client";

import { Options, QuestionSection } from "@/components/practice";
import {
  useCurrentQuestion,
  useQuestions,
  useSelectedSubject,
} from "@/stores/practice";
import type { Question } from "@/types";

export default function QuestionBlock() {
  const currentQuestion = useCurrentQuestion();
  const questions = useQuestions();
  const selectedSubject = useSelectedSubject();

  const currentQuestionsData = questions[selectedSubject] ?? [];
  const currentQuestionData: Question | undefined =
    currentQuestionsData[currentQuestion];

  return (
    <>
      {currentQuestionData && (
        <main className="flex flex-col gap-6 border-y border-border p-4 md:p-6 md:text-lg">
          <QuestionSection />
          <Options />
        </main>
      )}
    </>
  );
}
