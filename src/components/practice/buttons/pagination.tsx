"use client";

import {
  useCurrentQuestion,
  usePracticeActions,
  useQuestions,
  useSelectedAnswers,
  useSelectedSubject,
} from "@/stores/practice";

export default function Pagination() {
  const questions = useQuestions();
  const selectedAnswers = useSelectedAnswers();
  const subject = useSelectedSubject();
  const currentQuestion = useCurrentQuestion();

  const { setCurrentQuestion } = usePracticeActions();

  const currentQuestionsData = questions[subject] ?? [];

  const handlePaginationClick = (i: number) => setCurrentQuestion(i);

  return (
    <div className="grid grid-cols-5 gap-2 p-2 md:grid-cols-10 md:p-4 w-full">
      {currentQuestionsData.map((question, index) => {
        const isAnswered = question.id in selectedAnswers;
        return (
          <button
            key={question.id}
            type="button"
            onClick={() => handlePaginationClick(index)}
            className={`flex h-11 w-11 items-center justify-center rounded-2xl font-medium transition-colors ${currentQuestion === index ? "bg-tint text-on-tint" : isAnswered ? "bg-tint/20 text-tint" : "bg-muted text-muted-foreground hover:bg-muted/80"}`}
            aria-label={`Go to question ${index + 1}`}
          >
            {index + 1}
          </button>
        );
      })}
    </div>
  );
}
