"use client";

import { Timer } from "lucide-react";
import { useEffect, useRef } from "react";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  useCountdown,
  useHasHydrated,
  usePracticeActions,
  useSubmitted,
} from "@/stores/practice";

export default function ExamTimer() {
  const countdown = useCountdown();
  const hasHydrated = useHasHydrated();
  const submitted = useSubmitted();
  const { timeEnded, setCountdown } = usePracticeActions();
  const timeEndedCalledRef = useRef(false);

  useEffect(() => {
    if (!hasHydrated) return;
    if (submitted) {
      return;
    }

    if (
      typeof countdown !== "number" ||
      Number.isNaN(countdown) ||
      countdown < 0
    ) {
      return;
    }

    const endTime = Date.now() + countdown * 1000;

    const timerId = setInterval(() => {
      const now = Date.now();
      const secondsLeft = Math.max(0, Math.ceil((endTime - now) / 1000));

      setCountdown(secondsLeft);

      if (secondsLeft <= 0 && !timeEndedCalledRef.current) {
        timeEndedCalledRef.current = true;

        clearInterval(timerId);

        timeEnded().catch((error) => {
          console.error("Auto-submission failed:", error);
        });
      }
    }, 1000);

    return () => clearInterval(timerId);
  }, [hasHydrated, submitted, setCountdown, timeEnded, countdown]);

  if (!hasHydrated) {
    return <Skeleton className="h-10 w-24 rounded-2xl bg-muted" />;
  }

  const validCountdown =
    typeof countdown === "number" && !Number.isNaN(countdown) ? countdown : 0;
  const hh = String(Math.floor(validCountdown / 3600)).padStart(2, "0");
  const mm = String(Math.floor((validCountdown % 3600) / 60)).padStart(2, "0");
  const ss = String(validCountdown % 60).padStart(2, "0");

  return (
    <div className="flex items-center gap-2">
      <Timer className="text-muted-foreground" size={16} />
      <span className="bg-tint w-auto min-w-24 rounded-2xl px-4 py-2 text-center text-on-tint tabular-nums">
        {hh}:{mm}:{ss}
      </span>
    </div>
  );
}
