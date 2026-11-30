import { getPractices } from "@/services/analytics";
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
