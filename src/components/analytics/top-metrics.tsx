import { DayFlame, StreakFlame } from '@/components/dashboard/streak-flame';
import { MetricTile, SurfaceCard } from '@/components/jambite/ui';
import { formatSpeed, getDisplaySubject } from '@/helpers/format';
import { buildWeekWindow, getStreakTier } from '@/helpers/streak-calc';
import { cn } from '@/libraries/utils';

import type { AnalyticsResult, StreakSummary } from '@/types';

function getAccuracy(analytics: AnalyticsResult) {
  const totalAttempts = analytics.practiceAnalytics.totalAttempts;
  if (totalAttempts === 0) return 0;
  return Math.round((analytics.practiceAnalytics.totalCorrect / totalAttempts) * 100);
}

function formatDays(value: number) {
  return `${value} ${value === 1 ? 'day' : 'days'}`;
}

function StreakTierCard({ streak }: { streak: StreakSummary }) {
  if (streak.currentStreak <= 0) return null;
  const tier = getStreakTier(streak.currentStreak);
  const weekDays = buildWeekWindow(streak.practiceDates);
  const stats = [
    { key: 'longest', label: 'Best streak', value: formatDays(streak.longestStreak), image: '/images/icons/crown.png' },
    { key: 'total', label: 'Total days', value: formatDays(streak.practiceDates.length), image: '/images/icons/calender.png' }
  ];

  return (
    <SurfaceCard>
      <div className='flex flex-col items-center gap-3'>
        <div className='flex w-full flex-col items-center gap-4'>
          <StreakFlame count={streak.currentStreak} size={96} />
          <div className='flex flex-col items-center gap-0.5'>
            <p className='text-[10px] font-bold' style={{ color: '#B45309' }}>
              Active
            </p>
            <p className='text-center text-2xl' style={{ color: 'var(--color-muted-foreground)' }}>
              {tier.name}
            </p>
            <p className='text-center text-xs font-medium' style={{ color: 'var(--color-foreground)' }}>
              Current streak
            </p>
          </div>
        </div>
        <div className='flex w-full justify-between border-t border-border pt-4'>
          {weekDays.map((day) => (
            <div key={day.key} className='flex flex-col items-center gap-1.5'>
              <DayFlame day={day.dayLabel} done={day.active} size={36} />
              <span className='text-center text-xs' style={{ color: 'var(--color-muted-foreground)' }}>
                {day.weekdayLabel}
              </span>
            </div>
          ))}
        </div>
        <div className='flex w-full gap-2 border-t border-border pt-4'>
          {stats.map((stat) => (
            <div key={stat.key} className='flex flex-1 items-center justify-center gap-2 rounded-md border border-border px-3 py-2.5'>
              <img src={stat.image} alt='' aria-hidden='true' className='size-12 object-contain' />
              <div className='flex flex-col items-start gap-0.5'>
                <span className='text-lg font-bold' style={{ color: 'var(--color-foreground)' }}>
                  {stat.value}
                </span>
                <span className='text-xs font-medium' style={{ color: 'var(--color-muted-foreground)' }}>
                  {stat.label}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>
    </SurfaceCard>
  );
}

export function Metrics({ analytics, streak, dash }: { analytics: any; streak?: StreakSummary; dash?: boolean }) {
  const accuracy = getAccuracy(analytics);
  const bestSubject = analytics.subjectsScoreData[0];
  const bestScore = analytics.highestScore?.totalScore ?? bestSubject?.score ?? 0;
  const totals = analytics.practiceAnalytics;
  const speed = formatSpeed(totals.totalAttempts, totals.totalDuration);

  const metrics = [
    { key: 'practices', label: 'Practices', value: String(totals.totalPractices), subtitle: 'Sessions done', image: '/images/icons/computer.png' },
    { key: 'score', label: 'Best score', value: String(bestScore), subtitle: bestSubject ? `${getDisplaySubject(bestSubject.subject)} (${bestSubject.score})` : 'No data yet', image: '/images/icons/tick.png' },
    { key: 'accuracy', label: 'Accuracy', value: `${accuracy}%`, subtitle: `${totals.totalCorrect}/${totals.totalAttempts} correct`, image: '/images/icons/target.png' },
    { key: 'attempts', label: 'Attempts', value: String(totals.totalAttempts), subtitle: `${totals.totalQuestions} questions`, image: '/images/icons/pencil.png' },
    { key: 'top-subject', label: 'Top Subject', value: bestSubject ? `${bestSubject.score}%` : '0%', subtitle: bestSubject ? getDisplaySubject(bestSubject.subject) : 'No data yet', image: '/images/icons/book.png' },
    { key: 'speed', label: 'Speed', value: speed, subtitle: 'attempts per second', image: '/images/icons/flash.png' }
  ];

  return (
    <div className='flex flex-col gap-3'>
      {dash ? null : streak && <StreakTierCard streak={streak} />}
      <div className={cn('grid grid-cols-2 gap-3', !dash && 'md:grid-cols-3 lg:grid-cols-6')}>
        {metrics.map(({ key, subtitle, ...metric }) => (
          <MetricTile key={key} {...metric} subtitle={dash ? undefined : subtitle} />
        ))}
      </div>
    </div>
  );
}