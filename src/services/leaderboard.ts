import { getLeaderboard } from "@/libraries/web-api";
import type { LeaderboardRow } from "@/types/leaderboard";

// Cache the leaderboard for 5 minutes to avoid refetching on every navigation.
const LEADERBOARD_CACHE_TTL = 5 * 60 * 1000;
let _leaderboardCache: { data: LeaderboardRow[]; ts: number } | null = null;

export function invalidateLeaderboardCache() {
  _leaderboardCache = null;
}

/**
 * Global leaderboard from the web API (public endpoint, top 10).
 * The `limit` argument is accepted for API compatibility; the server decides
 * how many entries it returns.
 */
export const getGlobalLeaderboard = async (
  _limit = 25,
): Promise<LeaderboardRow[]> => {
  if (
    _leaderboardCache &&
    Date.now() - _leaderboardCache.ts < LEADERBOARD_CACHE_TTL
  ) {
    return _leaderboardCache.data.slice(0, _limit);
  }

  try {
    const entries = await getLeaderboard<any>();
    const rows: LeaderboardRow[] = entries.map((entry: any, index: number) => ({
      rank: index + 1,
      userId: entry.userId,
      fullname: entry.fullname || "Jambite",
      plays: 1,
      totalScore: entry.totalScore,
      duration: entry.duration,
      attempts: entry.totalAttempts,
      totalCorrect: entry.totalCorrect,
      totalAttempts: entry.totalAttempts,
    }));

    _leaderboardCache = { data: rows, ts: Date.now() };
    return rows;
  } catch (error) {
    console.error("getGlobalLeaderboard error", error);
    return [];
  }
};
