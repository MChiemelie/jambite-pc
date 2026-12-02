import { SectionHeading, SurfaceCard } from '@/components/jambite/ui';

import type { Practice } from '@/types';

export function PracticePreviewCard({ practices }: { practices: Practice[] }) {
  const preview = practices.slice(0, 5);

  return (
    <SurfaceCard>
      <div className='flex flex-col gap-4'>
        <SectionHeading title='Recent sessions' subtitle='Your latest practice sessions' image='/images/icons/computer.png' />
        {preview.length === 0 ? (
          <p className='py-4 text-center text-sm' style={{ color: 'var(--color-muted-foreground)' }}>
            Your recent sessions will show here.
          </p>
        ) : (
          <div className='grid grid-cols-1 gap-2.5 md:grid-cols-2'>
            {preview.map((practice) => {
              const isCompleted = practice.completed;
              const statusColor = isCompleted ? '#18A77A' : '#F59E0B';
              const duration = practice.duration > 0 ? `${Math.floor(practice.duration / 60)}m ${practice.duration % 60}s` : '0s';
              return (
                <div key={practice.practiceId} className='flex items-center justify-between gap-3 rounded-2xl px-4 py-3' style={{ backgroundColor: 'var(--color-surface-alt)' }}>
                  <div className='flex flex-col gap-0.5'>
                    <div className='flex items-center gap-2'>
                      <span className='text-sm font-bold' style={{ color: 'var(--color-foreground)' }}>
                        Score {practice.totalScore}
                      </span>
                      <span className='rounded-md px-1.5 py-0.5 text-[10px] font-medium tracking-wider uppercase' style={{ backgroundColor: `${statusColor}18`, color: statusColor }}>
                        {isCompleted ? 'Completed' : 'Saved'}
                      </span>
                    </div>
                    <span className='text-[10px]' style={{ color: 'var(--color-muted-foreground)' }}>
                      {practice.totalCorrect} / {practice.totalAttempts} correct
                    </span>
                  </div>
                  <div className='flex flex-col items-end gap-0.5'>
                    <span className='text-[10px] font-semibold tabular-nums' style={{ color: 'var(--color-foreground)' }}>
                      {duration}
                    </span>
                    <span className='text-[10px]' style={{ color: 'var(--color-muted-foreground)' }}>
                      duration
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </SurfaceCard>
  );
}