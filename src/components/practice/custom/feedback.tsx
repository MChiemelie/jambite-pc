"use client";

import parse from "html-react-parser";
import { Check, ThumbsUp, X } from "lucide-react";
import {
  useCurrentQuestion,
  useHasHydrated,
  useQuestions,
  useResultsFeedback,
  useSelectedSubject,
  useSubmitted,
} from "@/stores/practice";
import type { Question } from "@/types";

const renderFeedbackMessage = (fb: {
  type: string;
  userAnswer?: string;
  correctAnswer: string;
}) => {
  switch (fb.type) {
    case "correct":
      return (
        <p className="text-base md:text-lg text-foreground">
          You are Correct! <ThumbsUp className="inline h-4 w-4 text-tint" /> The
          answer is {fb.correctAnswer}{" "}
          <Check className="inline h-4 w-4 text-tint" />.
        </p>
      );
    case "incorrect":
      return (
        <p className="text-base md:text-lg text-foreground">
          <X className="inline h-4 w-4 text-danger-text" /> {fb.userAnswer} is
          incorrect. The correct answer is {fb.correctAnswer}{" "}
          <Check className="inline h-4 w-4 text-tint" />.
        </p>
      );
    case "unattempted":
      return (
        <p className="text-base md:text-lg text-foreground">
          You didn't attempt this question{" "}
          <X className="inline h-4 w-4 text-danger-text" />. The correct answer
          is {fb.correctAnswer} <Check className="inline h-4 w-4 text-tint" />.
        </p>
      );
    default:
      return null;
  }
};

export default function Feedback() {
  const hasHydrated = useHasHydrated();
  const submitted = useSubmitted();
  const currentQ = useCurrentQuestion();
  const feedbackMap = useResultsFeedback();
  const questions = useQuestions();
  const selectedSub = useSelectedSubject();

  if (!hasHydrated) return null;

  const currentQuestionsData = questions[selectedSub] ?? [];
  const currentQuestionData = currentQuestionsData[currentQ] as
    | Question
    | undefined;
  const currentQuestionId = currentQuestionData?.id;

  const fb =
    currentQuestionId != null ? feedbackMap[currentQuestionId] : undefined;

  if (!submitted || !fb) return null;

  return (
    <div className="flex flex-col gap-4">
      {renderFeedbackMessage(fb)}
      {currentQuestionData?.solution && (
        <p className="md:text-lg">
          Solution: {parse(currentQuestionData.solution)}
        </p>
      )}
    </div>
  );
}
