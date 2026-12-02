import { SurfaceCard } from '@/components/jambite/ui';

export function AnalyticsEmpty() {
  return (
    <SurfaceCard>
      <div className='flex flex-col items-center gap-3.5 py-12'>
        <img src='/images/icons/chart.png' alt='' aria-hidden='true' className='size-[120px] object-contain' />
        <p className='text-xl font-bold' style={{ color: 'var(--color-foreground)' }}>
          No stats yet
        </p>
        <p className='max-w-sm px-4 text-center text-sm leading-5' style={{ color: 'var(--color-muted-foreground)' }}>
          Finish one practice session to see your stats, speed and subject scores.
        </p>
      </div>
    </SurfaceCard>
  );
}