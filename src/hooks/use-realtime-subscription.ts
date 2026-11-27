import { useCallback, useEffect, useRef } from "react";
import { invalidateLeaderboardCache } from "@/services/leaderboard";
import { syncData } from "@/services/sync";

/**
 * Triggers sync on app start, window focus, and reconnect.
 *
 * No polling: the web API has no push channel, but the app is local-first and
 * syncs after every practice, so a 30-second poll only wastes requests.
 */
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
      if (document.visibilityState === "visible") doSync();
    };
    const handleOffline = () => {
      wasOffline.current = true;
    };
    const handleOnline = () => {
      // Only a real reconnect triggers a new run; mount already synced.
      if (wasOffline.current && navigator.onLine) doSync();
      wasOffline.current = false;
    };

    const isTauri =
      typeof window !== "undefined" &&
      ("__TAURI_INTERNALS__" in window || "__TAURI__" in window);

    if (isTauri) {
      // Documented Tauri v2 window event: enables a real desktop foreground
      // trigger. core:default already grants event listen/unlisten.
      void import("@tauri-apps/api/window")
        .then(({ getCurrentWindow }) =>
          getCurrentWindow().onFocusChanged(({ payload }) => {
            if (payload) doSync();
          }),
        )
        .then((unlisten) => {
          if (disposed) unlisten();
          else unlistenFocus = unlisten;
        })
        .catch(() => {
          document.addEventListener("visibilitychange", handleVisibility);
        });
    } else {
      document.addEventListener("visibilitychange", handleVisibility);
    }

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    return () => {
      disposed = true;
      unlistenFocus?.();
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [userId, doSync]);
}
