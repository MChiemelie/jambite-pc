import { AvatarBadge } from '@/components/jambite/ui';

import type { LeaderboardRow } from '@/types/leaderboard';

function getRankLabel(rank?: number): string {
  if (rank === 1) return '🥇';
  if (rank === 2) return '🥈';
  if (rank === 3) return '🥉';
  return String(rank ?? '');
}

export default function LeaderboardCard({ rows }: { rows: LeaderboardRow[] }) {
  if (rows.length === 0) {
    return (
      <p className='text-sm leading-5' style={{ color: 'var(--color-muted-foreground)' }}>
        No leaderboard data yet.
      </p>
    );
  }

  return (
    <div className='grid grid-cols-1 gap-2 md:grid-cols-2 xl:grid-cols-3'>
      {rows.map((row) => (
        <div key={row.userId} className='flex items-center gap-3 rounded-2xl px-4 py-3' style={{ backgroundColor: 'var(--color-surface-alt)' }}>
          <span className='text-sm font-bold' style={{ color: 'var(--color-tint-text)' }}>
            {getRankLabel(row.rank)}
          </span>
          <AvatarBadge name={row.fullname} size={32} />
          <div className='flex min-w-0 flex-1 flex-col gap-1'>
            <span className='truncate text-sm font-semibold' style={{ color: 'var(--color-foreground)' }}>
              {row.fullname}
            </span>
            <span className='text-xs' style={{ color: 'var(--color-muted-foreground)' }}>
              {row.totalCorrect}/{row.totalAttempts} correct
            </span>
          </div>
          <div className='flex flex-col items-end'>
            <span className='text-base font-bold tabular-nums' style={{ color: 'var(--color-foreground)' }}>
              {row.totalScore}
            </span>
            <span className='text-xs' style={{ color: 'var(--color-muted-foreground)' }}>
              score
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}