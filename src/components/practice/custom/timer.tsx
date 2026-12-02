'use client';

import { getCurrentWindow } from '@tauri-apps/api/window';
import { Timer } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Skeleton } from '@/components/shadcn/skeleton';
import { setRemainingSecondsProvider, useCountdown, useHasHydrated, usePracticeActions, useSubmitted } from '@/stores/practice';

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

  useEffect(() => {
    if (!hasHydrated || armedRef.current) return;
    if (typeof countdown !== 'number' || Number.isNaN(countdown)) return;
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
          console.error('Auto-submission failed:', error);
        });
      }
    }, 1000);
  }, [submitted, timeEnded, clearTimer, currentRemaining]);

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
      if (document.visibilityState === 'hidden') persistRemaining();
    };
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', pause);

    let unlistenClose: (() => void) | undefined;
    void getCurrentWindow()
      .onCloseRequested(async (event) => {
        event.preventDefault();
        pause();
        unlistenClose?.();
        try {
          await getCurrentWindow().destroy();
        } catch {}
      })
      .then((fn) => {
        unlistenClose = fn;
      })
      .catch(() => {});

    arm();

    return () => {
      pause();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', pause);
      unlistenClose?.();
      clearTimer();
    };
  }, [hasHydrated, submitted, arm, pause, clearTimer, persistRemaining]);

  if (!hasHydrated) {
    return <Skeleton className='h-10 w-24 rounded-2xl bg-muted' />;
  }

  const valid = Number.isFinite(display) ? Math.max(0, display) : 0;
  const hh = String(Math.floor(valid / 3600)).padStart(2, '0');
  const mm = String(Math.floor((valid % 3600) / 60)).padStart(2, '0');
  const ss = String(valid % 60).padStart(2, '0');

  return (
    <div className='flex items-center gap-2'>
      <Timer className='text-muted-foreground' size={16} />
      <span className='w-auto min-w-24 rounded-2xl bg-tint px-4 py-2 text-center text-on-tint tabular-nums'>
        {hh}:{mm}:{ss}
      </span>
    </div>
  );
}