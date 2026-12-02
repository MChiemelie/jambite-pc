import { useMemo } from 'react';
import { Pie, PieChart } from 'recharts';
import { SectionHeading, SurfaceCard } from '@/components/jambite/ui';
import { type ChartConfig, ChartContainer, ChartTooltip } from '@/components/shadcn/chart';
import { getDisplaySubject } from '@/helpers/format';

export default function SubjectsCard({ data }: { data: { subject: string; attempts: number; sessions: number }[] }) {
  const subjects = useMemo(() => data.slice(0, 5), [data]);
  const chartData = useMemo(() => subjects.map((item, index) => ({ ...item, display: getDisplaySubject(item.subject), fill: `var(--color-chart-${(index % 10) + 1})` })), [subjects]);
  const chartConfig = useMemo(() => {
    const config: ChartConfig = { sessions: { label: 'Practices' }, attempts: { label: 'Attempts' } };
    chartData.forEach((item) => {
      config[item.display] = { label: item.display, color: item.fill };
    });
    return config;
  }, [chartData]);

  const mostPracticed = chartData[0];

  return (
    <SurfaceCard>
      <div className='flex flex-col gap-4'>
        <SectionHeading title='Practice Volume' subtitle='Sessions and questions' image='/images/icons/book.png' />
        {chartData.length > 0 ? (
          <>
            <ChartContainer config={chartConfig} className='mx-auto aspect-square w-full max-w-60'>
              <PieChart>
                <ChartTooltip
                  cursor={false}
                  content={({ active, payload }) => {
                    if (active && payload?.length) {
                      const d = payload[0].payload;
                      return (
                        <div className='grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl'>
                          <div className='flex items-center gap-2 font-medium text-foreground'>
                            <div className='h-2 w-2 rounded-full' style={{ backgroundColor: d.fill }} />
                            {d.display}
                          </div>
                          <div className='grid gap-1.5 text-muted-foreground'>
                            <div className='flex items-center justify-between gap-4'>
                              <span>Practices</span>
                              <span className='font-mono font-medium text-foreground'>{d.sessions}</span>
                            </div>
                            <div className='flex items-center justify-between gap-4'>
                              <span>Attempts</span>
                              <span className='font-mono font-medium text-foreground'>{d.attempts}</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <Pie data={chartData} dataKey='sessions' outerRadius={60} />
                <Pie data={chartData} dataKey='attempts' innerRadius={70} outerRadius={90} />
              </PieChart>
            </ChartContainer>

            <div className='flex flex-col gap-2 pt-2'>
              {chartData.map((item) => (
                <div key={item.subject} className='flex items-center justify-between gap-2 rounded-xl px-3 py-2.5' style={{ backgroundColor: 'var(--color-surface-alt)' }}>
                  <span className='flex min-w-0 flex-1 items-center gap-2.5'>
                    <span className='size-2.5 rounded-full' style={{ backgroundColor: item.fill }} />
                    <span className='truncate text-xs font-medium' style={{ color: 'var(--color-foreground)' }}>
                      {item.display}
                    </span>
                  </span>
                  <span className='flex items-center gap-2'>
                    <span className='rounded-lg px-2 py-0.5 text-[11px] font-medium' style={{ backgroundColor: `${item.fill}15`, color: item.fill }}>
                      {item.sessions} sessions
                    </span>
                    <span className='rounded-lg px-2 py-0.5 text-[11px] font-medium' style={{ color: 'var(--color-muted-foreground)' }}>
                      {item.attempts} questions
                    </span>
                  </span>
                </div>
              ))}
            </div>

            {mostPracticed ? (
              <div className='flex flex-col items-center gap-0.5 rounded-2xl px-3 py-3' style={{ backgroundColor: 'var(--color-surface-alt)' }}>
                <span className='text-xs font-semibold' style={{ color: 'var(--color-foreground)' }}>
                  You practise {mostPracticed.display} the most
                </span>
                <span className='text-[11px]' style={{ color: 'var(--color-muted-foreground)' }}>
                  {mostPracticed.sessions} sessions · {mostPracticed.attempts} questions
                </span>
              </div>
            ) : null}
          </>
        ) : (
          <p className='py-4 text-center text-sm' style={{ color: 'var(--color-muted-foreground)' }}>
            No practice yet.
          </p>
        )}
      </div>
    </SurfaceCard>
  );
}