import { RefreshCcw } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { PracticeHistoryTable } from "@/components/analytics/practice-history-table";
import {
  AppButton,
  EmptyState,
  LoadingBlock,
  SurfaceCard,
} from "@/components/jambite/ui";
import { getPractices } from "@/services/analytics";
import type { Practice } from "@/types";

export default function HistoryPage() {
  const [loading, setLoading] = useState(true);
  const [_refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [practices, setPractices] = useState<Practice[]>([]);

  const loadHistory = useCallback(async (nextRefreshing = false) => {
    if (nextRefreshing) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }
    setError(null);

    try {
      setPractices(await getPractices());
    } catch {
      setError("We could not load your history right now.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  if (loading && practices.length === 0) {
    return (
      <div className="flex flex-1 justify-center px-4">
        <LoadingBlock label="Loading practice history..." />
      </div>
    );
  }

  if (error && practices.length === 0) {
    return (
      <div className="flex flex-1 px-4">
        <EmptyState
          title="History unavailable"
          description={error}
          action={
            <AppButton
              label="Retry"
              icon={RefreshCcw}
              onPress={() => loadHistory()}
            />
          }
        />
      </div>
    );
  }

  return (
    <div className="flex flex-1" style={{ overflow: "auto" }}>
      <div
        className="flex flex-col gap-6 py-4"
        style={{ width: "95%", margin: "0 auto" }}
      >
        <SurfaceCard>
          <div className="flex flex-col gap-3">
            <p className="text-[24px] font-bold leading-8 text-foreground">
              Time flies, you&apos;re the pilot.
            </p>
            <p className="text-sm text-muted-foreground">- Michael Altshuler</p>
          </div>
        </SurfaceCard>

        <PracticeHistoryTable practices={practices} />
      </div>
    </div>
  );
}
