import { useCallback, useEffect, useRef } from 'react';
import { invalidateLeaderboardCache } from '@/services/leaderboard';
import { syncData } from '@/services/sync';

export function useRealtimeSubscription(userId?: string) {
  const doSync = useCallback(() => {
    if (!userId) return;
    invalidateLeaderboardCache();
    syncData().catch(() => {});
  }, [userId]);

  const wasOffline = useRef(false);

  useEffect(() => {
    if (!userId) return;

    doSync();

    let disposed = false;
    let unlistenFocus: (() => void) | undefined;

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') doSync();
    };
    const handleOffline = () => {
      wasOffline.current = true;
    };
    const handleOnline = () => {
      if (wasOffline.current && navigator.onLine) doSync();
      wasOffline.current = false;
    };

    const isTauri = typeof window !== 'undefined' && ('__TAURI_INTERNALS__' in window || '__TAURI__' in window);

    if (isTauri) {
      void import('@tauri-apps/api/window')
        .then(({ getCurrentWindow }) =>
          getCurrentWindow().onFocusChanged(({ payload }) => {
            if (payload) doSync();
          })
        )
        .then((unlisten) => {
          if (disposed) unlisten();
          else unlistenFocus = unlisten;
        })
        .catch(() => {
          document.addEventListener('visibilitychange', handleVisibility);
        });
    } else {
      document.addEventListener('visibilitychange', handleVisibility);
    }

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      disposed = true;
      unlistenFocus?.();
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, [userId, doSync]);
}