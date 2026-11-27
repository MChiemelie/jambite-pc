import { Flame, Sparkles } from "lucide-react";
import { ProgressBar, SurfaceCard } from "@/components/jambite/ui";
import {
  buildWeekWindow,
  getNextMilestone,
  getStreakMotivation,
  getStreakStatus,
  getStreakTier,
} from "@/helpers/streak";

function _StreakSkeleton() {
  return (
    <SurfaceCard>
      <div className="animate-pulse space-y-4">
        <div
          className="h-16 rounded-2xl"
          style={{ backgroundColor: "var(--color-muted)" }}
        />
        <div className="flex justify-between">
          {["d0", "d1", "d2", "d3", "d4", "d5", "d6"].map((slotKey) => (
            <div key={slotKey} className="flex flex-col items-center gap-2">
              <div
                className="h-8 w-8 rounded-full"
                style={{ backgroundColor: "var(--color-muted)" }}
              />
              <div
                className="h-3 w-6 rounded"
                style={{ backgroundColor: "var(--color-muted)" }}
              />
            </div>
          ))}
        </div>
      </div>
    </SurfaceCard>
  );
}

export default function StreakCard({
  currentStreak,
  longestStreak,
  practiceDates,
}: {
  currentStreak: number;
  longestStreak: number;
  practiceDates: string[];
}) {
  const weekDays = buildWeekWindow(practiceDates);
  const tier = getStreakTier(currentStreak);
  const status = getStreakStatus(practiceDates);
  const motivation = getStreakMotivation(status, currentStreak);
  const nextMilestone = getNextMilestone(currentStreak);

  return (
    <SurfaceCard>
      <div className="flex flex-col gap-5">
        {/* Top Header Card */}
        <div
          className="flex flex-row items-center justify-between rounded-2xl px-3 py-2"
          style={{ backgroundColor: "var(--color-surface-alt)" }}
        >
          <div className="flex items-center gap-3">
            <div
              className="flex h-12 w-12 items-center justify-center rounded-2xl text-2xl shadow-sm"
              style={{ backgroundColor: `${tier.color}20` }}
            >
              {tier.emoji}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span
                  className="text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded-full"
                  style={{
                    backgroundColor: `${tier.color}25`,
                    color: tier.color,
                  }}
                >
                  {tier.name}
                </span>
              </div>
              <p
                className="text-[26px] font-bold tracking-tight"
                style={{ color: "var(--color-foreground)" }}
              >
                {currentStreak} {currentStreak === 1 ? "day" : "days"}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p
              className="text-xs font-medium"
              style={{ color: "var(--color-muted-foreground)" }}
            >
              Personal Best
            </p>
            <p
              className="text-lg font-semibold"
              style={{ color: "var(--color-tint-text)" }}
            >
              {longestStreak} {longestStreak === 1 ? "day" : "days"}
            </p>
          </div>
        </div>

        {/* Motivational Message */}
        <div className="flex items-center gap-2 px-1 text-sm font-medium text-foreground">
          <Sparkles className="h-4 w-4 text-primary shrink-0" />
          <span>{motivation}</span>
        </div>

        {/* Next Milestone Progress */}
        {nextMilestone && (
          <div className="flex flex-col gap-1.5 px-1">
            <div className="flex justify-between text-xs text-muted-foreground">
              <span>Next Milestone</span>
              <span>
                {nextMilestone.remaining}{" "}
                {nextMilestone.remaining === 1 ? "day" : "days"} to{" "}
                {nextMilestone.target} days
              </span>
            </div>
            <ProgressBar
              value={Math.min(
                100,
                Math.round(
                  ((nextMilestone.target - nextMilestone.remaining) /
                    nextMilestone.target) *
                    100,
                ),
              )}
            />
          </div>
        )}

        {/* 7-Day Weekly Rolling Window */}
        <div className="flex flex-row justify-between border-t border-border pt-4">
          {weekDays.map((day) => (
            <div key={day.key} className="flex flex-col items-center gap-1.5">
              <div
                className="flex h-9 w-9 items-center justify-center rounded-full text-xs font-semibold transition"
                style={{
                  backgroundColor: day.active
                    ? "var(--color-tint)"
                    : day.isToday
                      ? "var(--color-surface-alt)"
                      : "var(--color-subtle)",
                  color: day.active
                    ? "var(--color-on-tint)"
                    : day.isToday
                      ? "var(--color-tint)"
                      : "var(--color-muted-2)",
                  border: day.isToday ? "2px solid var(--color-tint)" : "none",
                }}
              >
                {day.active ? <Flame className="h-4 w-4" /> : day.dayLabel}
              </div>
              <span
                className="text-[11px] font-medium"
                style={{
                  color: day.isToday
                    ? "var(--color-foreground)"
                    : "var(--color-muted-foreground)",
                  fontWeight: day.isToday ? 600 : 400,
                }}
              >
                {day.weekdayLabel}
              </span>
            </div>
          ))}
        </div>
      </div>
    </SurfaceCard>
  );
}
