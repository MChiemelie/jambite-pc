"use client";

import { getCurrentWindow } from "@tauri-apps/api/window";
import { Timer } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Skeleton } from "@/components/shadcn/skeleton";
import {
  setRemainingSecondsProvider,
  useCountdown,
  useHasHydrated,
  usePracticeActions,
  useSubmitted,
} from "@/stores/practice";

/**
 * A wall-clock deadline lives in a ref; the interval only repaints. Sleep,
 * throttled tabs and slow frames therefore cannot accumulate drift, and the
 * store is written only on events (answer, navigation, hide, close, submit).
 *
 * Hiding/minimizing the window must NOT stop the clock: Tauri's
 * `backgroundThrottling` flag is unsupported on Windows, so the deadline —
 * not the visibility event — is the source of truth. A hidden event only
 * stamps the remaining seconds for crash safety; the deadline and the single
 * interval keep running. The clock stops only on a real exit (pagehide, Tauri
 * close request, or unmount), where the seconds are persisted too.
 */
export default function ExamTimer() {
  const countdown = useCountdown();
  const hasHydrated = useHasHydrated();
  const submitted = useSubmitted();
  const { timeEnded, persistSession } = usePracticeActions();

  const remainingRef = useRef(0);
  const endAtRef = useRef<number | null>(null);
  const intervalRef = useRef<number | null>(null);
  const armedRef = useRef(false);
  const endedRef = useRef(false);
  const [display, setDisplay] = useState(0);

  const currentRemaining = useCallback(() => {
    if (endAtRef.current === null) return remainingRef.current;
    return Math.max(0, Math.ceil((endAtRef.current - Date.now()) / 1000));
  }, []);

  useEffect(() => {
    setRemainingSecondsProvider(currentRemaining);
    return () => setRemainingSecondsProvider(null);
  }, [currentRemaining]);

  // Seed once from the persisted remaining seconds after hydration.
  useEffect(() => {
    if (!hasHydrated || armedRef.current) return;
    if (typeof countdown !== "number" || Number.isNaN(countdown)) return;
    remainingRef.current = Math.max(0, Math.ceil(countdown));
    setDisplay(remainingRef.current);
    armedRef.current = true;
  }, [hasHydrated, countdown]);

  const clearTimer = useCallback(() => {
    if (intervalRef.current !== null) {
      window.clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
  }, []);

  const arm = useCallback(() => {
    if (submitted || endedRef.current || remainingRef.current <= 0) return;
    clearTimer();
    endAtRef.current = Date.now() + remainingRef.current * 1000;
    intervalRef.current = window.setInterval(() => {
      const left = currentRemaining();
      setDisplay(left);
      if (left <= 0 && !endedRef.current) {
        endedRef.current = true;
        remainingRef.current = 0;
        clearTimer();
        void timeEnded().catch((error) => {
          console.error("Auto-submission failed:", error);
        });
      }
    }, 1000);
  }, [submitted, timeEnded, clearTimer, currentRemaining]);

  // Crash-safety stamp only: write the current seconds without touching the
  // deadline or the interval. Never used as a pause/resume mechanism.
  const persistRemaining = useCallback(() => {
    persistSession(currentRemaining());
  }, [currentRemaining, persistSession]);

  const pause = useCallback(() => {
    if (!armedRef.current) return;
    remainingRef.current = currentRemaining();
    endAtRef.current = null;
    clearTimer();
    persistSession(remainingRef.current);
  }, [currentRemaining, clearTimer, persistSession]);

  useEffect(() => {
    if (!hasHydrated || submitted || !armedRef.current) return;

    const onVisibility = () => {
      // Hidden/minimized: persist for crash safety, but keep the wall-clock
      // deadline and its interval running. Visible: nothing to re-arm — the
      // clock never stopped, so there is deliberately no resume logic here.
      if (document.visibilityState === "hidden") persistRemaining();
    };
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", pause);

    let unlistenClose: (() => void) | undefined;
    void getCurrentWindow()
      .onCloseRequested(async (event) => {
        event.preventDefault();
        pause();
        unlistenClose?.();
        try {
          await getCurrentWindow().destroy();
        } catch {
          // Browser dev mode has no Tauri window; nothing else to do.
        }
      })
      .then((fn) => {
        unlistenClose = fn;
      })
      .catch(() => {
        // Browser dev mode: the pagehide handler still persists the clock.
      });

    arm();

    return () => {
      pause();
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", pause);
      unlistenClose?.();
      clearTimer();
    };
  }, [hasHydrated, submitted, arm, pause, clearTimer, persistRemaining]);

  if (!hasHydrated) {
    return <Skeleton className="h-10 w-24 rounded-2xl bg-muted" />;
  }

  const valid = Number.isFinite(display) ? Math.max(0, display) : 0;
  const hh = String(Math.floor(valid / 3600)).padStart(2, "0");
  const mm = String(Math.floor((valid % 3600) / 60)).padStart(2, "0");
  const ss = String(valid % 60).padStart(2, "0");

  return (
    <div className="flex items-center gap-2">
      <Timer className="text-muted-foreground" size={16} />
      <span className="bg-tint w-auto min-w-24 rounded-2xl px-4 py-2 text-center text-on-tint tabular-nums">
        {hh}:{mm}:{ss}
      </span>
    </div>
  );
}
