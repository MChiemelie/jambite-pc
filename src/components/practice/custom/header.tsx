"use client";

import { useCurrentQuestion, useSelectedSubject } from "@/stores/practice";
import { KeyboardShortcutsDialog } from "./tips";

export default function QuestionHeader() {
  const currentQuestion = useCurrentQuestion();
  const selectedSubject = useSelectedSubject();

  return (
    <header className="flex flex-col items-center justify-between gap-4 p-4 sm:flex-row sm:items-start md:p-6">
      <div className="flex flex-col gap-1">
        <p className="text-tint text-center uppercase font-semibold">
          {selectedSubject}
        </p>
        <p className="text-center sm:text-justify text-muted-foreground">
          Question {currentQuestion + 1}
        </p>
      </div>
      <KeyboardShortcutsDialog />
    </header>
  );
}
