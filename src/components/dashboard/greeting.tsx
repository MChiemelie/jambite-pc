import { AvatarBadge, Pill, SurfaceCard } from "@/components/jambite/ui";

function getGreetingLabel() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardGreeting({
  fullname,
  practiceCount,
  currentStreak,
  unsyncedCount = 0,
  withCard = true,
}: {
  fullname: string;
  practiceCount: number;
  currentStreak: number;
  unsyncedCount?: number;
  withCard?: boolean;
}) {
  const firstName = fullname.split(/\s+/)[0] || "Jambite";

  const inner = (
    <div className=" flex flex-col gap-2">
      <div className=" flex items-center justify-between gap-2">
        <div className="flex flex-col gap-1">
          <h2
            className="text-2xl font-bold leading-8"
            style={{ fontFamily: "var(--font-heading)" }}
          >
            {getGreetingLabel()}, <br /> {firstName}.
          </h2>
          <p
            className="text-[12px] leading-6"
            style={{ color: "var(--color-muted-foreground)" }}
          >
            Let&apos;s ace today&apos;s practice!
          </p>
        </div>
        <AvatarBadge name={fullname || "Jambite User"} size={60} />
      </div>
      {withCard && (
        <div className="flex flex-wrap gap-2">
          <Pill label={`${practiceCount} practices`} selected />
          <Pill label={`${currentStreak} day streak`} />
          {unsyncedCount > 0 ? (
            <Pill label={`${unsyncedCount} unsynced`} variant="danger" />
          ) : (
            <Pill label="Synced" variant="success" />
          )}
        </div>
      )}
    </div>
  );

  if (withCard) {
    return <SurfaceCard className="w-full">{inner}</SurfaceCard>;
  }
  return inner;
}
