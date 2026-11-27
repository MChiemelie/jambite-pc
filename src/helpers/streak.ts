import { getPractices } from "@/services/analytics";
import { saveLocalUser } from "@/services/local-data";
import type { User } from "@/types";
import { calculateStreaksFromPractices } from "./streak-calc";

export {
  buildWeekWindow,
  getNextMilestone,
  getStreakMotivation,
  getStreakStatus,
  getStreakTier,
} from "./streak-calc";

/** Streaks across every local practice (all users on this device). */
export async function calculateStreaks() {
  const practices = await getPractices();
  return calculateStreaksFromPractices(practices as any);
}

/**
 * Update the local streak after a practice. Streaks stay device-local (the
 * web API does not accept streak fields), matching the mobile app.
 */
export async function updateStreak(
  user: User,
  practicedToday: boolean,
): Promise<boolean> {
  const local = await calculateStreaks();

  const lastPractice = practicedToday
    ? new Date().toISOString()
    : local.practiceDates[local.practiceDates.length - 1]
      ? new Date(
          local.practiceDates[local.practiceDates.length - 1],
        ).toISOString()
      : (user.lastPractice ?? null);

  const changed =
    local.currentStreak !== user.currentStreak ||
    local.longestStreak !== user.longestStreak ||
    practicedToday;

  if (!changed) return false;

  await saveLocalUser(
    {
      ...user,
      currentStreak: local.currentStreak,
      longestStreak: local.longestStreak,
      lastPractice,
    },
    false,
  );

  return true;
}
