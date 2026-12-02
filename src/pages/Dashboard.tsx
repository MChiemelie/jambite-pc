import { Update } from '@tauri-apps/plugin-updater';
import { RefreshCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { calculateAnalytics } from '../helpers/analytics';
import { Metrics } from '@/components/analytics/top-metrics';
import WhatsAppFloat from '@/components/custom/whatsapp-float';
import { DashboardGreeting, SelectSubjects, WordOfDayCard } from '@/components/dashboard';
import { AnnualEditionUpdateModal, AppButton, EmptyState, LoadingBlock, UpdateAvailableModal } from '@/components/jambite';
import { calculateStreaks } from '@/helpers/streak';
import { useAccessState } from '@/hooks/use-access-state';
import { checkForAppUpdates, getUserData, getWordFeed } from '@/services';
import { AnnualEditionInfo } from '@/types/update';

export default function Dashboard() {
  const { isOnline } = useAccessState();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<{ fullname?: string } | null>(null);
  const [analytics, setAnalytics] = useState<Awaited<ReturnType<typeof calculateAnalytics>> | null>(null);
  const [streak, setStreak] = useState({ currentStreak: 0, longestStreak: 0, practiceDates: [] as string[] });
  const [words, setWords] = useState<Awaited<ReturnType<typeof getWordFeed>>>([]);
  const [wordIndex, setWordIndex] = useState(0);
  const [updateInfo, setUpdateInfo] = useState<AnnualEditionInfo | null>(null);
  const [showUpdateModal, setShowUpdateModal] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<{ update: Update; version: string } | null>(null);
  const [installing, setInstalling] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [userResult, analyticsResult, streakResult, wordsResult] = await Promise.allSettled([getUserData(), calculateAnalytics(), calculateStreaks(), getWordFeed(5)]);

    if (userResult.status === 'fulfilled') setUser(userResult.value);
    if (analyticsResult.status === 'fulfilled') setAnalytics(analyticsResult.value);
    if (streakResult.status === 'fulfilled') setStreak(streakResult.value);
    if (wordsResult.status === 'fulfilled') {
      setWords(wordsResult.value);
      setWordIndex(0);
    }

    if (userResult.status === 'rejected' && analyticsResult.status === 'rejected' && wordsResult.status === 'rejected') {
      setError('Could not load your dashboard. Try again.');
    }

    setLoading(false);
  }, []);

  useEffect(() => {
    void loadDashboard();
    let cancelled = false;
    checkForAppUpdates()
      .then((result) => {
        if (cancelled) {
          if (result.status === 'ready') void result.update.close();
          return;
        }
        if (result.status === 'annual') {
          setUpdateInfo(result.info);
          setShowUpdateModal(true);
        } else if (result.status === 'ready') {
          setAvailableUpdate({ update: result.update, version: result.version });
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [loadDashboard]);

  const dismissUpdate = () => {
    if (availableUpdate) void availableUpdate.update.close();
    setAvailableUpdate(null);
    setUpdateError(null);
  };

  const installUpdate = async () => {
    if (!availableUpdate || installing) return;
    setInstalling(true);
    setUpdateError(null);
    try {
      await availableUpdate.update.downloadAndInstall();
    } catch {
      setUpdateError('Update failed. Try again later.');
      setInstalling(false);
    }
  };

  if (loading && !analytics) {
    return <LoadingBlock label='Loading your dashboard…' />;
  }

  if (!analytics && error) {
    return (
      <div className='flex flex-1 px-4 py-10'>
        <EmptyState title='Dashboard unavailable' description={error} image='/images/icons/chart.png' action={<AppButton label='Try again' icon={RefreshCcw} onPress={() => void loadDashboard()} />} />
      </div>
    );
  }

  return (
    <div className='mx-auto flex w-full gap-6 overflow-auto px-4 py-4'>
      <div className='flex flex-col gap-4'>
        <DashboardGreeting fullname={user?.fullname || 'Jambite'} currentStreak={streak.currentStreak} practiceDates={streak.practiceDates} />
        <Metrics dash analytics={analytics} streak={streak ?? undefined} />
      </div>

      <div className='grid grid-cols-1 gap-4 lg:grid-cols-2'>
        <SelectSubjects />
        {words.length > 0 ? (
          <WordOfDayCard words={words} currentIndex={wordIndex} onPrevious={() => setWordIndex((i) => Math.min(words.length - 1, i + 1))} onNext={() => setWordIndex((i) => Math.max(0, i - 1))} />
        ) : (
          <EmptyState title='No word today' description={isOnline ? 'The daily word could not load. The rest of your dashboard still works.' : "You're offline, so the word can't update. Everything else works."} image='/images/icons/book.png' />
        )}
      </div>

      <WhatsAppFloat />
      <AnnualEditionUpdateModal visible={showUpdateModal} updateInfo={updateInfo} onDismiss={() => setShowUpdateModal(false)} />
      <UpdateAvailableModal visible={availableUpdate !== null} version={availableUpdate?.version ?? ''} installing={installing} error={updateError} onInstall={() => void installUpdate()} onDismiss={dismissUpdate} />
    </div>
  );
}