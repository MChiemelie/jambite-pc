import { useNavigate } from 'react-router-dom';
import { AppButton, SurfaceCard } from '@/components/jambite/ui';

export function HistoryEmpty() {
  const navigate = useNavigate();

  return (
    <SurfaceCard>
      <div className='flex flex-col items-center gap-5 py-5'>
        <img src='/images/icons/calender.png' alt='' aria-hidden='true' className='size-[120px] object-contain' />
        <div className='flex flex-col items-center gap-2'>
          <p className='text-[10px] font-medium tracking-[2px] uppercase' style={{ color: 'var(--color-tint-text)' }}>
            Start here
          </p>
          <p className='text-center text-xl font-bold' style={{ color: 'var(--color-foreground)' }}>
            No practice history yet
          </p>
          <p className='max-w-[300px] text-center text-sm leading-5' style={{ color: 'var(--color-muted-foreground)' }}>
            Finish a practice session to see your scores, accuracy and speed here.
          </p>
        </div>
        <div className='w-full max-w-sm'>
          <AppButton label='Start Practising' onPress={() => navigate('/subjects')} />
        </div>
      </div>
    </SurfaceCard>
  );
}