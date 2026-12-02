import { RefreshCcw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { HistoryEmpty, PracticeHistoryItem } from '@/components/history';
import { AppButton, EmptyState, LoadingBlock } from '@/components/jambite/ui';
import { getPerformances, getPractices } from '@/services/analytics';

import type { Performance, Practice } from '@/types';

export default function HistoryPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [practices, setPractices] = useState<Practice[]>([]);
  const [performances, setPerformances] = useState<Performance[]>([]);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [practiceList, performanceList] = await Promise.all([getPractices(), getPerformances()]);
      setPractices(practiceList);
      setPerformances(performanceList);
    } catch {
      setError('Could not load your history. Try again.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadHistory();
  }, [loadHistory]);

  const performancesByPractice = useMemo(() => {
    const grouped = new Map<string, Performance[]>();
    for (const performance of performances) {
      const rows = grouped.get(performance.practiceId) ?? [];
      rows.push(performance);
      grouped.set(performance.practiceId, rows);
    }
    return grouped;
  }, [performances]);

  if (loading && practices.length === 0) {
    return (
      <div className='flex flex-1 justify-center px-4'>
        <LoadingBlock label='Loading your history…' />
      </div>
    );
  }

  if (error && practices.length === 0) {
    return (
      <div className='flex flex-1 px-4 py-10'>
        <EmptyState title='History unavailable' description={error} image='/images/icons/computer.png' action={<AppButton label='Retry' icon={RefreshCcw} onPress={() => void loadHistory()} />} />
      </div>
    );
  }

  if (practices.length === 0) {
    return (
      <div className='mx-auto w-full max-w-3xl px-4 py-4'>
        <HistoryEmpty />
      </div>
    );
  }

  return (
    <div className='mx-auto grid w-full grid-cols-1 gap-4 px-4 py-4 md:grid-cols-2 lg:grid-cols-3'>
      {practices.map((practice) => (
        <PracticeHistoryItem key={practice.practiceId} practice={practice} performances={performancesByPractice.get(practice.practiceId ?? '') ?? []} />
      ))}
    </div>
  );
}