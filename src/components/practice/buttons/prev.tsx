"use client";

import { useKey } from "react-use";
import {
  isTypingTarget,
  useCurrentQuestion,
  usePracticeActions,
} from "@/stores/practice";

export default function PreviousQuestionButton() {
  const currentQuestion = useCurrentQuestion();

  const { previousQuestion } = usePracticeActions();

  const handlePreviousQuestion = () => {
    if (currentQuestion > 0) previousQuestion();
  };

  useKey(
    (e: KeyboardEvent) =>
      !isTypingTarget(e.target) && e.key.toLowerCase() === "p",
    handlePreviousQuestion,
    undefined,
    [currentQuestion],
  );
  useKey(
    (e: KeyboardEvent) => !isTypingTarget(e.target) && e.key === "ArrowLeft",
    handlePreviousQuestion,
    undefined,
    [currentQuestion],
  );

  return (
    <button
      aria-label="Previous Question Button"
      type="button"
      onClick={handlePreviousQuestion}
      disabled={currentQuestion === 0}
      className="bg-tint col-span-1 min-h-11 min-w-11 rounded-2xl py-1 text-base text-on-tint disabled:cursor-not-allowed disabled:opacity-50 md:text-lg"
    >
      Previous
    </button>
  );
}
