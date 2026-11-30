"use client";

import { subjectPathMap } from "@/data/subjects";
import {
  usePracticeActions,
  useQuestions,
  useSelectedSubject,
  useUnattemptedQuestions,
} from "@/stores/practice";
import CalculatorDialog from "./calculator";

export default function Subjects() {
  const selectedSubject = useSelectedSubject();
  const unattemptedQuestions = useUnattemptedQuestions();
  const questions = useQuestions();

  const { setCurrentQuestion, setSelectedSubject } = usePracticeActions();

  const handleSubjectChange = (subject: string) => {
    setSelectedSubject(subject);
    const unattempted = unattemptedQuestions[subject] || [];
    const idx = questions[subject]?.findIndex((q) => q.id === unattempted[0]);
    setCurrentQuestion(idx !== -1 ? idx : 0);
  };

  return (
    <div className="flex w-full items-center gap-3 uppercase">
      <div className="flex w-full items-center gap-2">
        <div className="grid w-full grid-cols-2 place-items-stretch gap-2 sm:grid-cols-4 lg:max-w-3xl">
          {Object.keys(questions).map((subject) => (
            <button
              key={subject}
              type="button"
              onClick={() => handleSubjectChange(subject)}
              aria-label={`Go to ${subjectPathMap[subject] || subject} questions`}
              className={`flex w-full cursor-pointer flex-col items-center justify-center rounded-2xl p-2 text-center uppercase ${selectedSubject === subject ? "text-tint border-tint border-2" : "bg-tint text-on-tint"}`}
            >
              {subjectPathMap[subject] || subject}
            </button>
          ))}
        </div>
        <span className="bg-tint hidden rounded-2xl p-2 text-on-tint md:block">
          <CalculatorDialog />
        </span>
      </div>
    </div>
  );
}
