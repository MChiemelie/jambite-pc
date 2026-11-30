"use client";

import { useKey } from "react-use";
import { useCurrentQuestionData } from "@/hooks/use-current-question-data";
import {
  isTypingTarget,
  useCurrentQuestion,
  usePracticeActions,
} from "@/stores/practice";

export default function NextQuestionButton() {
  const currentQuestion = useCurrentQuestion();
  const { currentQuestionsData } = useCurrentQuestionData();

  const { nextQuestion } = usePracticeActions();

  const isLastQuestion =
    currentQuestionsData.length === 0 ||
    currentQuestion >= currentQuestionsData.length - 1;

  const handleNextQuestion = () => {
    if (currentQuestion < currentQuestionsData.length - 1) {
      nextQuestion();
    }
  };

  useKey(
    (e: KeyboardEvent) =>
      !isTypingTarget(e.target) && e.key.toLowerCase() === "n",
    handleNextQuestion,
    undefined,
    [handleNextQuestion],
  );
  useKey(
    (e: KeyboardEvent) => !isTypingTarget(e.target) && e.key === "ArrowRight",
    handleNextQuestion,
    undefined,
    [handleNextQuestion],
  );

  return (
    <button
      aria-label="Next Question"
      type="button"
      onClick={handleNextQuestion}
      disabled={isLastQuestion}
      className="bg-tint col-span-1 min-h-11 min-w-11 rounded-2xl py-1 text-base text-on-tint disabled:cursor-not-allowed disabled:opacity-50 md:text-lg"
    >
      Next
    </button>
  );
}
