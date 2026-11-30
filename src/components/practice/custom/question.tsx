"use client";

import parse from "html-react-parser";
import { useCurrentQuestionData } from "@/hooks/use-current-question-data";
import type { Question } from "@/types";

export default function QuestionSection() {
  const { currentQuestionData } = useCurrentQuestionData();

  const { question, image, section } = currentQuestionData ?? ({} as Question);

  return (
    <section className="flex flex-col gap-4">
      {image && (
        <img
          src={`/images/questions/${image}`}
          alt="Question illustration"
          width={500}
          height={500}
          className="mx-auto max-w-md"
        />
      )}
      {section && (
        <section className="max-h-64 overflow-y-auto">
          {parse(section.charAt(0).toUpperCase() + section.slice(1))}
        </section>
      )}
      <p>{parse(question)}</p>
    </section>
  );
}
