import type { AnalyticsResult } from "@/types";
import AccuracyCard from "./accuracy";
import AttemptsCard from "./attempts";
import DurationCard from "./duration";
import PrecisionCard from "./precision";
import ScoresCard from "./scores";
import SubjectsCard from "./subjects";

export default function AnalyticsGrid({
  analytics,
}: {
  analytics: AnalyticsResult;
}) {
  const pa = analytics.practiceAnalytics;

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 gap-4">
      <AccuracyCard
        totalCorrect={pa.totalCorrect}
        totalAttempts={pa.totalAttempts}
        totalIncorrect={pa.totalIncorrect}
      />
      <AttemptsCard
        totalAttempts={pa.totalAttempts}
        totalQuestions={pa.totalQuestions}
      />
      <ScoresCard data={analytics.subjectsScoreData} />
      <SubjectsCard data={analytics.subjectsAttemptsData} />
      <DurationCard data={analytics.durationData} />
      <PrecisionCard data={analytics.acumenData} />
    </div>
  );
}
