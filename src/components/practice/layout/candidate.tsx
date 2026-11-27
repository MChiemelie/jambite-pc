"use client";

import { useUser } from "@/contexts";
import { subjectPathMap } from "@/data/subjects";
import {
  useNumberAttempted,
  useQuestions,
  useSelectedSubject,
  useTotalNumberAttempted,
} from "@/stores/practice";

export default function Candidate() {
  const numberAttempted = useNumberAttempted();
  const totalNumberAttempted = useTotalNumberAttempted();
  const questions = useQuestions();
  const { user } = useUser();
  const selectedSubject = useSelectedSubject();

  const totalQuestions = Object.values(questions).reduce(
    (acc, subjectQuestions) => acc + (subjectQuestions?.length || 0),
    0,
  );
  const attemptsForSubject = numberAttempted[selectedSubject] || 0;
  const totalQuestionsForSubject = questions[selectedSubject]?.length || 0;

  return (
    <aside
      className="mx-auto w-full rounded-2xl border border-border bg-card md:max-w-64"
      style={{ fontFamily: "'Outfit', sans-serif" }}
    >
      <h2 className="border-b border-border p-3 text-center text-foreground font-semibold">
        Candidate Details
      </h2>
      <div className="flex flex-col gap-3 rounded-2xl p-3 text-center text-muted-foreground">
        <img
          src="/assets/qr.png"
          alt="QR Code"
          width={100}
          height={100}
          className="mx-auto"
        />
        <img
          src="/images/profile/default.png"
          alt="Avatar"
          width={100}
          height={100}
          className="mx-auto aspect-square h-24 w-24 rounded-full object-cover"
        />
        <p className="font-semibold uppercase text-foreground">
          {user?.fullname || "JOE DOE"}
        </p>
        <p className="uppercase text-muted-foreground">
          {user?.userId || "0123456789"}
        </p>
        <p className="text-muted-foreground">Seat Number: 1234</p>
        <p className="text-muted-foreground">
          Attempted {attemptsForSubject} of {totalQuestionsForSubject}
          <br />
          <span className="uppercase text-tint">
            {subjectPathMap[selectedSubject] || selectedSubject}
          </span>
        </p>
        <p className="text-muted-foreground">
          Total Attempts {totalNumberAttempted} of {totalQuestions}
        </p>
      </div>
    </aside>
  );
}
