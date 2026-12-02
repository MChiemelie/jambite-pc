import { DayFlame, StreakFlame } from './streak-flame';
import { SurfaceCard } from '@/components/jambite/ui';
import { getGreetingLabel } from '@/helpers/format';
import { buildWeekWindow, getStreakMotivation, getStreakStatus } from '@/helpers/streak-calc';

const STATUS_COLORS = { completed: '#22C55E', 'at-risk': '#F59E0B', broken: 'var(--color-danger-text)', none: 'var(--color-muted-2)' } as const;

export default function DashboardGreeting({ fullname, currentStreak, practiceDates }: { fullname: string; currentStreak: number; practiceDates: string[] }) {
  const firstName = fullname.split(/\s+/)[0] || 'Jambite';
  const status = getStreakStatus(practiceDates);
  const motivation = getStreakMotivation(status, currentStreak);
  const weekDays = buildWeekWindow(practiceDates);

  return (
    <SurfaceCard>
      <div className='flex flex-col gap-4'>
        <div className='flex flex-col items-center justify-between gap-4'>
          <div className='flex flex-col gap-1'>
            <h2 className='text-2xl leading-8 font-bold' style={{ fontFamily: 'var(--font-heading)' }}>
              {getGreetingLabel()}, {firstName}.
            </h2>
            <div className='flex items-center gap-1.5'>
              <span aria-hidden='true' className='size-3 rounded-full' style={{ backgroundColor: STATUS_COLORS[status] }} />
              <span className='text-xs' style={{ color: 'var(--color-muted-2)' }}>
                {motivation}
              </span>
            </div>
          </div>
          <StreakFlame count={currentStreak} size={72} />
        </div>
        <div className='flex justify-between border-t border-border pt-4'>
          {weekDays.map((day) => (
            <div key={day.key} className='flex flex-col items-center gap-1.5'>
              <DayFlame day={day.dayLabel} done={day.active} size={36} />
              <span className='text-center text-xs' style={{ color: 'var(--color-muted-foreground)' }}>
                {day.weekdayLabel}
              </span>
            </div>
          ))}
        </div>
      </div>
    </SurfaceCard>
  );
}