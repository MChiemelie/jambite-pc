"use client";

import { subjectPathMap } from "@/data/subjects";
import {
  useDuration,
  useNumberAttempted,
  useQuestions,
  useSubjectScores,
  useTotalCorrect,
  useTotalNumberAttempted,
  useTotalQuestions,
  useTotalScore,
} from "@/stores/practice";

export default function Results() {
  const questions = useQuestions();
  const totalNumberAttempted = useTotalNumberAttempted();
  const subjectScores = useSubjectScores();
  const totalCorrect = useTotalCorrect();
  const totalScore = useTotalScore();
  const duration = useDuration();
  const numberAttempted = useNumberAttempted();
  const totalQuestions = useTotalQuestions();

  const durationMinutes = Math.floor(duration / 60);
  const durationSeconds = duration % 60;

  return (
    <div className="gap-1 text-center text-xs sm:text-sm md:text-base text-foreground">
      <div className="grid gap-2 sm:grid-cols-4">
        <div className="rounded-2xl bg-muted p-3">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Accuracy
            </span>
            <span className="text-sm font-semibold text-muted-foreground">
              {totalCorrect}/{totalNumberAttempted}
            </span>
          </div>

          <div className="mt-2 flex items-center justify-between">
            <div className="text-2xl font-bold text-tint">
              {totalNumberAttempted > 0
                ? ((totalCorrect / totalNumberAttempted) * 100).toFixed(1)
                : "0.0"}
              %
            </div>
            <div className="ml-3 text-xs text-muted-foreground">
              of attempted
            </div>
          </div>

          <div className="mt-3 h-2 w-full rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-tint"
              style={{
                width: `${
                  totalNumberAttempted > 0
                    ? ((totalCorrect / totalNumberAttempted) * 100).toFixed(1)
                    : "0"
                }%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-muted p-3">
          <div className="flex items-baseline justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Total Attempts
            </span>
            <span className="text-sm font-semibold text-muted-foreground">
              {totalNumberAttempted}/{totalQuestions}
            </span>
          </div>

          <div className="mt-2 flex items-center justify-between">
            <div className="text-2xl font-bold text-tint">
              {totalQuestions > 0
                ? ((totalNumberAttempted / totalQuestions) * 100).toFixed(1)
                : "0.0"}
              %
            </div>
            <div className="ml-3 text-xs text-muted-foreground">
              attempt rate
            </div>
          </div>

          <div className="mt-3 h-2 w-full rounded-full bg-muted">
            <div
              className="h-2 rounded-full bg-tint"
              style={{
                width: `${
                  totalQuestions > 0
                    ? ((totalNumberAttempted / totalQuestions) * 100).toFixed(1)
                    : "0"
                }%`,
              }}
            />
          </div>
        </div>

        <div className="rounded-2xl bg-muted p-3 flex flex-col justify-center">
          <span className="text-xs font-medium text-muted-foreground">
            Duration
          </span>
          <div className="mt-2 text-lg font-semibold text-foreground">
            {durationMinutes}m {durationSeconds}s
          </div>
          <div className="mt-1 text-xs text-muted-foreground">
            {totalNumberAttempted > 0
              ? `~${Math.round(duration / totalNumberAttempted)}s / attempt`
              : "No attempts recorded"}
          </div>
        </div>

        <div className="rounded-2xl bg-muted p-3 flex flex-col justify-center">
          <span className="text-xs font-medium text-muted-foreground">
            Total Score
          </span>
          <div className="mt-2 text-2xl font-bold text-tint">{totalScore}</div>
          <div className="mt-1 text-xs text-muted-foreground">Out of 400</div>
        </div>
      </div>
      <table className="w-full table-auto mt-4">
        <thead>
          <tr className="border-b border-border">
            <th className="px-2 py-2 text-xs sm:text-sm md:px-4 md:text-base lg:py-2 text-muted-foreground font-medium">
              Subject
            </th>
            <th className="px-2 py-2 text-xs sm:text-sm md:px-4 md:text-base lg:py-2 text-muted-foreground font-medium">
              Correct
            </th>
            <th className="px-2 py-2 text-xs sm:text-sm md:px-4 md:text-base lg:py-2 text-muted-foreground font-medium">
              Score (100)
            </th>
            <th className="px-2 py-2 text-xs sm:text-sm md:px-4 md:text-base lg:py-2 text-muted-foreground font-medium">
              Attempts (%)
            </th>
          </tr>
        </thead>
        <tbody>
          {Object.keys(questions).map((subject) => {
            const totalForSubject = questions[subject].length;
            const correctForSubject = subjectScores[subject] || 0;
            const jambScoreForSubject =
              totalForSubject > 0
                ? ((correctForSubject / totalForSubject) * 100).toFixed()
                : "0";
            const attemptedForSubject = numberAttempted[subject] || 0;
            const attemptPercentage =
              totalForSubject > 0
                ? ((attemptedForSubject / totalForSubject) * 100).toFixed()
                : "0";

            return (
              <tr key={subject} className="border-b border-border">
                <td className="px-2 py-2 text-xs sm:text-sm md:px-4 md:text-base lg:py-2 text-foreground">
                  {subjectPathMap[subject] || subject}
                </td>
                <td className="px-2 py-2 text-xs sm:text-sm md:px-4 md:text-base lg:py-2 text-foreground">
                  {correctForSubject}
                </td>
                <td className="px-2 py-2 text-xs sm:text-sm md:px-4 md:text-base lg:py-2 text-tint">
                  {jambScoreForSubject}
                </td>
                <td className="px-2 py-2 text-xs sm:text-sm md:px-4 md:text-base lg:py-2 text-muted-foreground">
                  {attemptedForSubject}/{totalForSubject} ({attemptPercentage})
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
