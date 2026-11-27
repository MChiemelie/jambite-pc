/**
 * Pure streak math — no database or service imports.
 * Ported from the mobile app so both clients compute identical streaks.
 */

function toDateKey(date: Date): string | null {
  if (Number.isNaN(date.getTime())) return null;
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getTodayKey(): string {
  return toDateKey(new Date()) || "1970-01-01";
}

function getDaysDifference(date1Key: string, date2Key: string): number {
  if (!date1Key || !date2Key) return 0;
  const [y1, m1, d1] = date1Key.split("-").map(Number);
  const [y2, m2, d2] = date2Key.split("-").map(Number);

  if (Number.isNaN(y1) || Number.isNaN(y2)) return NaN;

  // Use UTC to measure pure calendar days regardless of local time/DST
  const u1 = Date.UTC(y1, m1 - 1, d1);
  const u2 = Date.UTC(y2, m2 - 1, d2);

  return Math.floor((u2 - u1) / (1000 * 60 * 60 * 24));
}

export function calculateStreaksFromPractices(
  practices: Array<{ createdAt?: string | Date }>,
): { currentStreak: number; longestStreak: number; practiceDates: string[] } {
  if (!practices || practices.length === 0) {
    return { currentStreak: 0, longestStreak: 0, practiceDates: [] };
  }

  const practiceDates = Array.from(
    new Set(
      practices
        .map((p) => toDateKey(new Date(p.createdAt as string | Date)))
        .filter((d): d is string => d !== null),
    ),
  ).sort();

  let longestStreak = 1;
  let streak = 1;

  for (let i = 1; i < practiceDates.length; i++) {
    const daysDiff = getDaysDifference(practiceDates[i - 1], practiceDates[i]);
    if (daysDiff === 1) {
      streak++;
      longestStreak = Math.max(longestStreak, streak);
    } else {
      streak = 1;
    }
  }

  const today = getTodayKey();
  const lastPracticeDate = practiceDates[practiceDates.length - 1];
  const daysSinceLastPractice = getDaysDifference(lastPracticeDate, today);

  let currentStreak = 0;
  if (!Number.isNaN(daysSinceLastPractice) && daysSinceLastPractice <= 1) {
    currentStreak = 1;
    for (let i = practiceDates.length - 2; i >= 0; i--) {
      const daysDiff = getDaysDifference(
        practiceDates[i],
        practiceDates[i + 1],
      );
      if (daysDiff === 1) {
        currentStreak++;
      } else {
        break;
      }
    }
  }

  return { currentStreak, longestStreak, practiceDates };
}

// ── Tiers / milestones / week window ─────────────────────────────────────

type StreakTier = { name: string; emoji: string; color: string };
type StreakStatus = "completed" | "at-risk" | "broken" | "none";
type WeekDay = {
  key: string;
  dayLabel: string;
  weekdayLabel: string;
  active: boolean;
  isToday: boolean;
  isFuture: boolean;
};

const STREAK_TIERS: Array<{ min: number; tier: StreakTier }> = [
  { min: 365, tier: { name: "Eternal", emoji: "💎", color: "#1E40AF" } },
  { min: 100, tier: { name: "Legendary", emoji: "👑", color: "#155DFC" } },
  { min: 50, tier: { name: "Unstoppable", emoji: "⚡", color: "#2563EB" } },
  { min: 30, tier: { name: "Inferno", emoji: "✨", color: "#3B82F6" } },
  { min: 14, tier: { name: "Blaze", emoji: "🚀", color: "#0284C7" } },
  { min: 7, tier: { name: "Flame", emoji: "🔥", color: "#0EA5E9" } },
  { min: 1, tier: { name: "Spark", emoji: "✨", color: "#38BDF8" } },
];

const NO_STREAK_TIER: StreakTier = {
  name: "No Streak",
  emoji: "💤",
  color: "#a1a1a1",
};

export function getStreakTier(currentStreak: number): StreakTier {
  if (currentStreak <= 0) return NO_STREAK_TIER;
  for (const entry of STREAK_TIERS) {
    if (currentStreak >= entry.min) return entry.tier;
  }
  return NO_STREAK_TIER;
}

export function getStreakStatus(practiceDates: string[]): StreakStatus {
  if (!practiceDates || practiceDates.length === 0) return "none";

  const today = getTodayKey();
  const sorted = [...practiceDates].sort();
  const lastPractice = sorted[sorted.length - 1];
  const daysSince = getDaysDifference(lastPractice, today);

  if (daysSince === 0) return "completed";
  if (daysSince === 1) return "at-risk";
  return "broken";
}

const MILESTONES = [7, 14, 30, 50, 100, 365];

export function getNextMilestone(
  currentStreak: number,
): { target: number; remaining: number } | null {
  for (const target of MILESTONES) {
    if (currentStreak < target) {
      return { target, remaining: target - currentStreak };
    }
  }
  return null;
}

const WEEKDAY_FORMATTER = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
});

export function buildWeekWindow(practiceDates: string[]): WeekDay[] {
  const practiced = new Set(practiceDates);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayKey = toDateKey(today) || "";

  const dayOfWeek = today.getDay();
  const mondayOffset = dayOfWeek === 0 ? 6 : dayOfWeek - 1;
  const monday = new Date(today);
  monday.setDate(today.getDate() - mondayOffset);

  const days: WeekDay[] = [];

  for (let i = 0; i < 7; i++) {
    const date = new Date(monday);
    date.setDate(monday.getDate() + i);
    const key = toDateKey(date) || "";

    days.push({
      key,
      dayLabel: String(date.getDate()),
      weekdayLabel: WEEKDAY_FORMATTER.format(date),
      active: practiced.has(key),
      isToday: key === todayKey,
      isFuture: key > todayKey,
    });
  }

  return days;
}

const MOTIVATION_COMPLETED = [
  "You're on fire! Keep it up!",
  "Amazing consistency! See you tomorrow!",
  "Another day conquered! 💪",
  "Practice complete — streak secured!",
];

const MOTIVATION_AT_RISK = [
  "Practice today to keep your streak alive!",
  "Don't break the chain — practice now!",
  "Your streak needs you today!",
  "One session away from extending your streak!",
];

const MOTIVATION_BROKEN = [
  "Every champion starts somewhere. Begin again!",
  "A fresh start is a new opportunity!",
  "Start a new streak today!",
];

const MOTIVATION_NONE = [
  "Complete your first practice to start a streak!",
  "Begin your journey — practice today!",
];

export function getStreakMotivation(
  status: StreakStatus,
  currentStreak: number,
): string {
  const pick = (arr: string[]) => arr[currentStreak % arr.length];

  switch (status) {
    case "completed":
      return pick(MOTIVATION_COMPLETED);
    case "at-risk":
      return pick(MOTIVATION_AT_RISK);
    case "broken":
      return pick(MOTIVATION_BROKEN);
    case "none":
      return pick(MOTIVATION_NONE);
  }
}
