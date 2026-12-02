import { RefreshCcw, Trophy } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import OfflineBanner from '@/components/custom/offline-banner';
import WhatsAppFloat from '@/components/custom/whatsapp-float';
import { AppButton, EmptyState, LoadingBlock, SectionHeading, SurfaceCard } from '@/components/jambite/ui';
import LeaderboardCard from '@/components/leaderboard/leaderboard-table';
import { useAccessState } from '@/hooks/use-access-state';
import { getGlobalLeaderboard, invalidateLeaderboardCache } from '@/services/leaderboard';

import type { LeaderboardRow } from '@/types/leaderboard';

export default function LeaderboardPage() {
  const { isOnline } = useAccessState();
  const [data, setData] = useState<LeaderboardRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await getGlobalLeaderboard(50);
      setData(result);
    } catch {
      setError('Could not load the leaderboard. Check your connection.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadLeaderboard();
  }, [loadLeaderboard]);

  const wasOnline = useRef(isOnline);
  const dataSize = useRef(data.length);
  dataSize.current = data.length;
  useEffect(() => {
    const cameOnline = !wasOnline.current && isOnline;
    wasOnline.current = isOnline;
    if (cameOnline && dataSize.current === 0) {
      invalidateLeaderboardCache();
      void loadLeaderboard();
    }
  }, [isOnline, loadLeaderboard]);

  const retry = () => {
    invalidateLeaderboardCache();
    void loadLeaderboard();
  };

  if (loading && data.length === 0) {
    return (
      <div className='flex flex-1 justify-center px-4 py-10'>
        <LoadingBlock label='Loading the league…' />
      </div>
    );
  }

  if (data.length === 0 && !isOnline) {
    return (
      <div className='flex flex-1 px-4 py-10'>
        <EmptyState title="You're offline" description='The leaderboard needs internet. Your history, stats and offline practice still work.' image='/images/icons/wifi.png' action={<AppButton label='Retry' icon={RefreshCcw} onPress={retry} />} />
      </div>
    );
  }

  if (data.length === 0 && error) {
    return (
      <div className='flex flex-1 px-4 py-10'>
        <EmptyState title='Leaderboard unavailable' description='Could not load the leaderboard. Check your connection.' image='/images/icons/flag.png' action={<AppButton label='Try again' icon={RefreshCcw} onPress={retry} />} />
      </div>
    );
  }

  return (
    <div className='mx-auto flex w-full flex-col gap-6 px-4 py-4'>
      <OfflineBanner />
      <SurfaceCard>
        <div className='flex flex-col gap-4'>
          <SectionHeading title='League of Champions' subtitle='Top students in Jambite' image='/images/icons/trophy.png' />
          {data.length === 0 ? (
            <div className='flex flex-col items-center gap-4 py-8'>
              <Trophy className='size-12' style={{ color: 'var(--color-muted-2)' }} />
              <p className='text-sm' style={{ color: 'var(--color-muted-foreground)' }}>
                No scores yet. Practise to get on the board!
              </p>
            </div>
          ) : (
            <LeaderboardCard rows={data} />
          )}
        </div>
      </SurfaceCard>
      <WhatsAppFloat />
    </div>
  );
}