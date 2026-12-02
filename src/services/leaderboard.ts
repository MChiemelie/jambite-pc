import { getLeaderboard } from '@/libraries/web-api';

import type { LeaderboardRow } from '@/types/leaderboard';

const LEADERBOARD_CACHE_TTL = 5 * 60 * 1000;
let _leaderboardCache: { data: LeaderboardRow[]; ts: number } | null = null;

export function invalidateLeaderboardCache() {
  _leaderboardCache = null;
}

export const getGlobalLeaderboard = async (_limit = 25): Promise<LeaderboardRow[]> => {
  const cache = _leaderboardCache;
  if (cache && cache.ts + LEADERBOARD_CACHE_TTL > Date.now()) {
    return cache.data.slice(0, _limit);
  }

  const entries = await getLeaderboard<any>();
  const rows: LeaderboardRow[] = entries.map((entry: any, index: number) => ({ rank: index + 1, userId: entry.userId, fullname: entry.fullname || 'Jambite', totalScore: entry.totalScore, duration: entry.duration, totalCorrect: entry.totalCorrect, totalAttempts: entry.totalAttempts }));

  _leaderboardCache = { data: rows, ts: Date.now() };
  return rows;
};