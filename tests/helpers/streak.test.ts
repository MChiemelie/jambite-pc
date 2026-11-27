import { describe, expect, it } from "vitest";
import {
  buildWeekWindow,
  calculateStreaksFromPractices,
  getNextMilestone,
  getStreakStatus,
  getStreakTier,
} from "@/helpers/streak-calc";

describe("calculateStreaksFromPractices", () => {
  it("returns zero streaks for no practices", () => {
    expect(calculateStreaksFromPractices([])).toEqual({
      currentStreak: 0,
      longestStreak: 0,
      practiceDates: [],
    });
  });

  it("counts consecutive days", () => {
    const practices = [
      { createdAt: "2026-11-11T12:00:00Z" },
      { createdAt: "2026-11-12T12:00:00Z" },
      { createdAt: "2026-11-13T12:00:00Z" },
    ];
    const result = calculateStreaksFromPractices(practices);
    expect(result.longestStreak).toBe(3);
    expect(result.practiceDates).toEqual([
      "2026-11-11",
      "2026-11-12",
      "2026-11-13",
    ]);
  });

  it("breaks the streak on a gap", () => {
    const practices = [
      { createdAt: "2026-11-11T12:00:00Z" },
      { createdAt: "2026-11-13T12:00:00Z" },
    ];
    const result = calculateStreaksFromPractices(practices);
    expect(result.longestStreak).toBe(1);
  });

  it("deduplicates same-day practices", () => {
    const practices = [
      { createdAt: "2026-11-11T08:00:00Z" },
      { createdAt: "2026-11-11T18:00:00Z" },
    ];
    const result = calculateStreaksFromPractices(practices);
    expect(result.practiceDates).toEqual(["2026-11-11"]);
    expect(result.longestStreak).toBe(1);
  });
});

describe("getStreakTier", () => {
  it("returns No Streak at zero", () => {
    expect(getStreakTier(0).name).toBe("No Streak");
  });

  it("returns Spark at 1", () => {
    expect(getStreakTier(1).name).toBe("Spark");
  });

  it("returns Flame at 7", () => {
    expect(getStreakTier(7).name).toBe("Flame");
  });
});

describe("getStreakStatus", () => {
  it("returns none for no practices", () => {
    expect(getStreakStatus([])).toBe("none");
  });
});

describe("getNextMilestone", () => {
  it("returns the next milestone", () => {
    expect(getNextMilestone(5)).toEqual({ target: 7, remaining: 2 });
  });

  it("returns null past the last milestone", () => {
    expect(getNextMilestone(400)).toBeNull();
  });
});

describe("buildWeekWindow", () => {
  it("builds a 7-day week with one today", () => {
    const week = buildWeekWindow([]);
    expect(week).toHaveLength(7);
    expect(week.filter((day) => day.isToday)).toHaveLength(1);
  });
});
