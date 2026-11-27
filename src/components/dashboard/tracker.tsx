import {
  CheckCheck,
  LaptopMinimalCheck,
  type LucideIcon,
  Target,
  Timer,
  Trophy,
  Wifi,
} from "lucide-react";

function CompactMetric({
  value,
  icon: Icon,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
}) {
  return (
    <div
      className="flex h-12 w-full items-center gap-2 rounded-xl px-3 py-2"
      style={{
        backgroundColor: "var(--color-surface-alt)",
        border: "1px solid var(--color-border)",
      }}
    >
      <Icon className="size-6" style={{ color: "var(--color-tint)" }} />
      <span
        className="font-semibold text-sm"
        style={{ color: "var(--color-foreground)" }}
      >
        {value}
      </span>
    </div>
  );
}

export default function DashboardTrackerGrid({
  analytics,
  userRank,
  unsyncedCount = 0,
}: {
  analytics: {
    accuracy: number;
    totalCorrect: number;
    totalAttempts: number;
    totalQuestions: number;
    totalPractices: number;
    totalScore: number;
    bestScore: number;
    bestDuration: number;
    bestSubject: string;
    bestSubjectScore: number;
  };
  userRank?: number;
  unsyncedCount?: number;
}) {
  const bestTimeFormatted =
    analytics.bestDuration > 0
      ? `${Math.floor(analytics.bestDuration / 60)}m ${analytics.bestDuration % 60}s`
      : "None";

  const metrics: { label: string; value: string; icon: LucideIcon }[] = [
    { label: "League", value: userRank ? `#${userRank}` : "—", icon: Trophy },
    { label: "Score", value: `${analytics.bestScore}`, icon: CheckCheck },
    { label: "Accuracy", value: `${analytics.accuracy}%`, icon: Target },
    { label: "Time", value: bestTimeFormatted, icon: Timer },
    {
      label: "Practices",
      value: `${analytics.totalPractices}`,
      icon: LaptopMinimalCheck,
    },
    {
      label: "Online",
      value: unsyncedCount > 0 ? "Offline" : "Online",
      icon: Wifi,
    },
  ];

  return (
    <div className="grid w-full grid-cols-2 gap-2">
      {metrics.map((metric) => (
        <CompactMetric
          key={metric.label}
          label={metric.label}
          value={metric.value}
          icon={metric.icon}
        />
      ))}
    </div>
  );
}
