"use client";

import { Options, QuestionSection } from "@/components/practice";
import { useCurrentQuestionData } from "@/hooks/use-current-question-data";

export default function QuestionBlock() {
  const { currentQuestionData } = useCurrentQuestionData();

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
