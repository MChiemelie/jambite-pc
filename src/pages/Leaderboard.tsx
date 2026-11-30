import { Award, RefreshCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import OfflineBanner from "@/components/custom/offline-banner";
import {
  AppButton,
  EmptyState,
  LoadingBlock,
  SurfaceCard,
} from "@/components/jambite/ui";
import LeaderboardCard from "@/components/leaderboard/leaderboard-table";
import {
  getGlobalLeaderboard,
  invalidateLeaderboardCache,
} from "@/services/leaderboard";

import type { LeaderboardRow } from "@/types/leaderboard";

export default function LeaderboardPage() {
  const [data, setData] = useState<LeaderboardRow[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getGlobalLeaderboard(50);
      setData(result);
    } catch {
      setError("We could not load the leaderboard right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  if (loading && !data) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <LoadingBlock label="Loading leaderboard..." />
      </div>
    );
  }

  if (error && !data) {
    return (
      <div className="flex flex-1 items-center justify-center">
        <EmptyState
          icon={Award}
          title="Leaderboard unavailable"
          description={error}
          action={
            <AppButton
              label="Try again"
              icon={RefreshCcw}
              onPress={() => void loadLeaderboard()}
            />
          }
        />
      </div>
    );
  }

  return (
    <div className="relative mx-auto flex w-full flex-col gap-6 overflow-auto px-4 py-2">
      <OfflineBanner />
      <SurfaceCard>
        <div className="flex flex-col gap-4">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-semibold">🏆 League of Champions</h1>
            <AppButton
              label="Refresh"
              icon={RefreshCcw}
              onPress={() => {
                invalidateLeaderboardCache();
                void loadLeaderboard();
              }}
              tone="ghost"
            />
          </div>
          <LeaderboardCard data={data ?? []} />
        </div>
      </SurfaceCard>
    </div>
  );
}
