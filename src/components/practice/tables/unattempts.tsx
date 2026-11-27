"use client";

import { subjectPathMap } from "@/data/subjects";
import { useUnattemptedQuestions } from "@/stores/practice";

export default function UnattemptedSummary() {
  const unattemptedQuestions = useUnattemptedQuestions();

  const totalUnattempted = Object.values(unattemptedQuestions).flat().length;

  return (
    <>
      {totalUnattempted > 0 ? (
        <>
          <p className="block w-full text-center text-muted-foreground">
            You still have {totalUnattempted} unattempted question(s).
          </p>
          <table className="w-full table-auto mt-2">
            <thead>
              <tr className="border-b border-border">
                <th className="px-2 py-2 md:px-4 text-muted-foreground font-medium">
                  Subject
                </th>
                <th className="px-2 py-2 md:px-4 text-muted-foreground font-medium">
                  Unattempted
                </th>
              </tr>
            </thead>
            <tbody>
              {Object.keys(unattemptedQuestions).map((subject) => (
                <tr key={subject} className="border-b border-border">
                  <td className="px-2 py-2 text-xs font-semibold sm:text-sm md:px-4 md:text-base text-foreground">
                    {subjectPathMap[subject] || subject}
                  </td>
                  <td className="px-2 py-2 text-center text-xs sm:text-sm md:px-4 md:text-base text-muted-foreground">
                    {unattemptedQuestions[subject]?.length || 0}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className="text-center text-xs sm:text-sm md:text-base text-muted-foreground">
          Ensure you have reviewed your answers before submission.
        </p>
      )}
    </>
  );
}
