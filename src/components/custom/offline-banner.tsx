'use client';

import { useAccessState } from '@/hooks/use-access-state';

export default function OfflineBanner({ message = "You're offline. Showing the last leaderboard." }: { message?: string }) {
  const { isOnline } = useAccessState();
  if (isOnline) return null;

  return (
    <div className='rounded-2xl px-4 py-3 text-sm text-muted-foreground' style={{ backgroundColor: 'var(--color-muted-2)' }} role='status'>
      {message}
    </div>
  );
}