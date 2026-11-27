import {
  AvatarBadge,
  SectionHeading,
  SurfaceCard,
} from "@/components/jambite/ui";
import type { LeaderboardRow } from "@/types/leaderboard";

export default function LeaderboardCard({ data }: { data: LeaderboardRow[] }) {
  return (
    <SurfaceCard>
      <div className="flex flex-col gap-4">
        <SectionHeading
          title="🏆 A League of Champions"
          subtitle="The best students make are on this list. You too can!"
        />

        {data.length === 0 ? (
          <p
            className="text-sm leading-5"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Leaderboard data is not available for this session yet.
          </p>
        ) : (
          data.map((row, index) => (
            <div
              key={row.userId}
              className="flex flex-row items-center gap-3 rounded-2xl px-4 py-3"
              style={{ backgroundColor: "var(--color-surface-alt)" }}
            >
              <span
                className="text-base font-bold"
                style={{ color: "var(--color-tint-text)" }}
              >
                {row.rank ?? index + 1}
              </span>
              <AvatarBadge name={row.fullname} size={42} />
              <div className="flex flex-1 flex-col gap-1">
                <span
                  className="text-base font-semibold"
                  style={{ color: "var(--color-foreground)" }}
                >
                  {row.fullname}
                </span>
                <span
                  className="text-xs"
                  style={{ color: "var(--color-muted-foreground)" }}
                >
                  {row.totalCorrect}/{row.totalAttempts} correct -{" "}
                  {row.attempts} attempts
                </span>
              </div>
              <div className="items-end text-right">
                <span
                  className="text-lg font-bold"
                  style={{ color: "var(--color-foreground)" }}
                >
                  {row.totalScore}
                </span>
                <p
                  className="text-xs"
                  style={{ color: "var(--color-muted-foreground)" }}
                >
                  score
                </p>
              </div>
            </div>
          ))
        )}
      </div>
    </SurfaceCard>
  );
}
