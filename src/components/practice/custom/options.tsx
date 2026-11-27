"use client";

import parse from "html-react-parser";
import { useCallback, useMemo, useState } from "react";
import { useKey } from "react-use";
import {
  useCurrentQuestion,
  usePracticeActions,
  useQuestions,
  useSelectedAnswers,
  useSelectedSubject,
  useSubmitted,
} from "@/stores/practice";
import type { Question } from "@/types";

const isTyping = () => {
  const el = document?.activeElement as HTMLElement | null;
  if (!el) return false;
  const tag = el.tagName;
  if (!tag) return false;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  return !!el.isContentEditable;
};

export default function Options() {
  const questions = useQuestions();
  const submitted = useSubmitted();
  const currentQuestion = useCurrentQuestion();
  const selectedSubject = useSelectedSubject();
  const selectedAnswers = useSelectedAnswers();

  const { setUnattemptedQuestions, selectAnswer } = usePracticeActions();

  const [_showKeyboardTip, setShowKeyboardTip] = useState(() => {
    try {
      return localStorage.getItem("kbdTipHidden") !== "true";
    } catch {
      return true;
    }
  });

  const _hideKeyboardTip = () => {
    try {
      localStorage.setItem("kbdTipHidden", "true");
    } catch {
      /* ignore */
    }
    setShowKeyboardTip(false);
  };

  const currentQuestionsData = questions[selectedSubject] ?? [];

  const currentQuestionData =
    currentQuestionsData[currentQuestion] || ({} as Question);

  if (import.meta.env.DEV) {
    console.debug("Options — currentQuestionData", { currentQuestionData });
  }

  const option = useMemo(() => {
    const raw = (currentQuestionData as any)?.option;
    if (!raw || typeof raw !== "object") return null;
    const normalized = Object.fromEntries(
      Object.entries(raw).map(([k, v]) => [String(k).toUpperCase(), v]),
    ) as Record<string, string>;

    const filtered: Record<string, string> = {};
    ["A", "B", "C", "D"].forEach((k) => {
      if (normalized[k]) filtered[k] = normalized[k];
    });
    return Object.keys(filtered).length ? filtered : null;
  }, [currentQuestionData]);

  const currentQuestionId = (currentQuestionData as any)?.id as number;
  const questionText = (currentQuestionData as any)?.question ?? "";
  const selectedOption = currentQuestionId
    ? (selectedAnswers[currentQuestionId] ?? null)
    : null;

  const handleAnswerSelection = useCallback(
    (qid: number | string | undefined, opt: string) => {
      if (qid == null) return;
      selectAnswer({
        questionId: qid as any,
        selectedOption: opt,
        subject: selectedSubject,
      });
      setUnattemptedQuestions(selectedSubject, qid as any);
    },
    [selectAnswer, setUnattemptedQuestions, selectedSubject],
  );

  const makeHandler = useCallback(
    (key: string) => () => {
      if (submitted || !option || !option[key]) return;
      handleAnswerSelection(currentQuestionId, key);
    },
    [submitted, option, handleAnswerSelection, currentQuestionId],
  );

  useKey(
    (e: KeyboardEvent) => !isTyping() && e.key.toLowerCase() === "a",
    makeHandler("A"),
    undefined,
    [makeHandler],
  );
  useKey(
    (e: KeyboardEvent) => !isTyping() && e.key.toLowerCase() === "b",
    makeHandler("B"),
    undefined,
    [makeHandler],
  );
  useKey(
    (e: KeyboardEvent) => !isTyping() && e.key.toLowerCase() === "c",
    makeHandler("C"),
    undefined,
    [makeHandler],
  );
  useKey(
    (e: KeyboardEvent) => !isTyping() && e.key.toLowerCase() === "d",
    makeHandler("D"),
    undefined,
    [makeHandler],
  );

  if (!option) {
    return (
      <div className="rounded-2xl bg-danger-bg p-4 text-sm text-danger-text">
        No options available for this question. Check console for{" "}
        <code>currentQuestionData</code>.
      </div>
    );
  }

  const order = ["A", "B", "C", "D"];

  const inputClasses = submitted ? "opacity-50" : "";

  return (
    <fieldset className="flex flex-col gap-2 border-0">
      <legend className="sr-only">
        Options for question: {parse(questionText)}
      </legend>

      <ol type="A" className="flex flex-col gap-2">
        {order.map((key) => {
          const value = option[key];
          if (!value) return null;
          const id = `q_${String(currentQuestionId)}_opt_${key}`;
          const isSelected = selectedOption === key;
          return (
            <li key={key}>
              <label
                htmlFor={id}
                className={`flex cursor-pointer items-center gap-4 rounded-2xl border p-3 transition-colors ${isSelected ? "border-tint bg-tint/10" : "border-border hover:border-tint/50"} ${inputClasses}`}
              >
                <div
                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full border-2 ${isSelected ? "border-tint bg-tint" : "border-muted-foreground/30"} transition-colors`}
                >
                  {isSelected && (
                    <div className="h-2.5 w-2.5 rounded-full bg-on-tint" />
                  )}
                </div>
                <input
                  id={id}
                  className="sr-only"
                  type="radio"
                  name={`question_${String(currentQuestionId)}`}
                  value={key}
                  checked={isSelected}
                  onChange={() => handleAnswerSelection(currentQuestionId, key)}
                  disabled={submitted}
                />
                <div className="flex-1">
                  <div className="flex items-center gap-3">
                    <span className="font-semibold uppercase text-foreground">
                      {key}.
                    </span>
                    <div className="prose max-w-none text-foreground">
                      {parse(value)}
                    </div>
                  </div>
                </div>
              </label>
            </li>
          );
        })}
      </ol>
    </fieldset>
  );
}
