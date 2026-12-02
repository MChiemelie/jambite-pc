import { RefreshCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AnalyticsEmpty } from '@/components/analytics/empty-state';
import AnalyticsGrid from '@/components/analytics/grid';
import { Metrics } from '@/components/analytics/top-metrics';
import { AppButton, EmptyState, LoadingBlock } from '@/components/jambite/ui';
import { calculateAnalytics } from '@/helpers/analytics';
import { calculateStreaks } from '@/helpers/streak';

type AnalyticsData = Awaited<ReturnType<typeof calculateAnalytics>>;
type StreakData = Awaited<ReturnType<typeof calculateStreaks>>;

export default function AnalyticsPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [streak, setStreak] = useState<StreakData | null>(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [analyticsResult, streakResult] = await Promise.allSettled([calculateAnalytics(), calculateStreaks()]);
      if (analyticsResult.status === 'fulfilled') setData(analyticsResult.value);
      if (streakResult.status === 'fulfilled') setStreak(streakResult.value);
      if (analyticsResult.status === 'rejected' && streakResult.status === 'rejected') {
        throw new Error('analytics unavailable');
      }
    } catch {
      setError('Could not load your stats. Try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAnalytics();
  }, [loadAnalytics]);

  if (loading && !data) {
    return (
      <div className='flex flex-1 justify-center px-4 py-10'>
        <LoadingBlock label='Loading your stats…' />
      </div>
    );
  }

  if (!data && error) {
    return (
      <div className='flex flex-1 px-4 py-10'>
        <EmptyState title='Analytics unavailable' description={error} image='/images/icons/chart.png' action={<AppButton label='Retry' icon={RefreshCcw} onPress={() => void loadAnalytics()} />} />
      </div>
    );
  }

  if (!data) return null;

  const hasData = data.practices.length > 0;

  return (
    <div className='mx-auto flex w-full flex-col gap-6 px-4 py-4'>
      {hasData ? (
        <>
          <Metrics analytics={data} streak={streak ?? undefined} />
          <AnalyticsGrid analytics={data} />
        </>
      ) : (
        <AnalyticsEmpty />
      )}
    </div>
  );
}