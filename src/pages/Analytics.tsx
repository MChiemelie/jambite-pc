import { ChartLine, RefreshCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import AnalyticsGrid from "@/components/analytics/grid";
import {
  AppButton,
  EmptyState,
  LoadingBlock,
  MetricTile,
  SurfaceCard,
} from "@/components/jambite/ui";
import { calculateAnalytics } from "@/helpers/analytics";

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [_refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<any>(null);

  const loadAnalytics = useCallback(async (nextRefreshing = false) => {
    if (nextRefreshing) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      const result = await calculateAnalytics();
      setData(result);
    } catch {
      setError("We could not load your analytics right now.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading && !data) {
    return (
      <div className="flex flex-1 justify-center px-4 py-10">
        <LoadingBlock label="Loading analytics..." />
      </div>
    );
  }

  if (!data && error) {
    return (
      <div className="flex flex-1 px-4 py-10">
        <EmptyState
          title="Analytics unavailable"
          description={error}
          action={
            <AppButton
              label="Retry"
              icon={RefreshCcw}
              onPress={() => loadAnalytics()}
            />
          }
        />
      </div>
    );
  }

  const analytics = data;
  const pa = analytics?.practiceAnalytics || {};
  const hasData = Boolean(analytics && analytics.practices?.length > 0);

  const accuracy =
    pa.totalAttempts > 0
      ? Math.round((pa.totalCorrect / pa.totalAttempts) * 100)
      : 0;

  const bestSubject =
    analytics?.subjectsScoreData?.[0]?.subject || "No subject data yet";
  const bestSubjectScore = analytics?.subjectsScoreData?.[0]?.score || 0;

  return (
    <div className="flex flex-1 py-4" style={{ overflow: "auto" }}>
      <div
        className="flex flex-col gap-6"
        style={{ width: "95%", margin: "0 auto" }}
      >
        <SurfaceCard>
          <div className="flex flex-col gap-3">
            <p className="text-[24px] font-bold leading-8 text-foreground">
              Above all else, show the data.
            </p>
            <p className="text-sm text-muted-foreground">Edward R. Tufte</p>
          </div>
        </SurfaceCard>

        {hasData ? (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
              <div className="min-w-[47%] flex-1">
                <MetricTile
                  label="Accuracy"
                  value={`${accuracy}%`}
                  subtitle={`${pa.totalCorrect}/${pa.totalAttempts} correct`}
                  // icon={ChartLine}
                />
              </div>
              <div className="min-w-[47%] flex-1">
                <MetricTile
                  label="Attempts"
                  value={`${pa.totalAttempts}`}
                  subtitle={`${pa.totalQuestions} total questions`}
                />
              </div>
              <div className="min-w-[47%] flex-1">
                <MetricTile
                  label="Best subject"
                  value={`${bestSubjectScore}%`}
                  subtitle={
                    bestSubject === "No subject data yet"
                      ? bestSubject
                      : bestSubject
                  }
                />
              </div>
              <div className="min-w-[47%] flex-1">
                <MetricTile
                  label="Average duration"
                  value={`${pa.totalPractices > 0 ? Math.round(pa.totalDuration / pa.totalPractices / 60) : 0}m`}
                  subtitle="Mean practice length"
                />
              </div>
            </div>

            <AnalyticsGrid analytics={analytics} />
          </>
        ) : (
          <SurfaceCard>
            <div className="flex flex-col items-center gap-3 py-10">
              <div className="rounded-full bg-muted p-4">
                <ChartLine className="size-6 text-foreground" />
              </div>
              <p className="text-lg font-semibold text-foreground">
                You have not practiced yet.
              </p>
              <p className="text-center text-sm leading-5 text-muted-foreground">
                There is nothing to analyse until your first completed practice
                is recorded.
              </p>
            </div>
          </SurfaceCard>
        )}
      </div>
    </div>
  );
}
