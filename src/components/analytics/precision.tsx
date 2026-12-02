import { useMemo } from 'react';
import { Bar, BarChart, CartesianGrid, XAxis } from 'recharts';
import { SectionHeading, SurfaceCard } from '@/components/jambite/ui';
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip } from '@/components/shadcn/chart';
import { getDisplaySubject } from '@/helpers/format';

const chartConfig = { correct: { label: 'Correct', color: 'var(--color-chart-2)' }, incorrect: { label: 'Incorrect', color: 'var(--color-chart-3)' } } satisfies ChartConfig;

export default function PrecisionCard({ data }: { data: { subject: string; correct: number; incorrect: number }[] }) {
  const chartData = useMemo(() => data.map((item) => ({ ...item, fullSubject: getDisplaySubject(item.subject) })), [data]);

  const topSubject = chartData.length
    ? chartData.reduce((a, b) => {
        const ratioA = a.incorrect === 0 ? a.correct : a.correct / a.incorrect;
        const ratioB = b.incorrect === 0 ? b.correct : b.correct / b.incorrect;
        return ratioA > ratioB ? a : b;
      })
    : null;

  return (
    <SurfaceCard>
      <div className='flex flex-col gap-4'>
        <SectionHeading title='Subject accuracy' subtitle='Correct and wrong answers by subject' image='/images/icons/target.png' />
        {chartData.length > 0 ? (
          <>
            <ChartContainer config={chartConfig} className='min-h-[200px] w-full'>
              <BarChart accessibilityLayer data={chartData}>
                <CartesianGrid vertical={false} />
                <XAxis dataKey='fullSubject' tickLine={false} tickMargin={10} axisLine={false} tickFormatter={(value) => value.slice(0, 12)} />
                <ChartTooltip
                  cursor={false}
                  content={({ active, payload }) => {
                    if (active && payload?.length) {
                      const d = payload[0].payload;
                      return (
                        <div className='grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl'>
                          <div className='font-medium text-foreground'>{d.fullSubject}</div>
                          <div className='grid gap-1.5 text-muted-foreground'>
                            <div className='flex items-center justify-between gap-4'>
                              <span className='flex items-center gap-2'>
                                <span className='size-2 rounded-full bg-chart-2' />
                                Correct
                              </span>
                              <span className='font-mono font-medium text-foreground'>{d.correct}</span>
                            </div>
                            <div className='flex items-center justify-between gap-4'>
                              <span className='flex items-center gap-2'>
                                <span className='size-2 rounded-full bg-chart-3' />
                                Incorrect
                              </span>
                              <span className='font-mono font-medium text-foreground'>{d.incorrect}</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <ChartLegend content={<ChartLegendContent />} />
                <Bar dataKey='correct' stackId='a' fill='var(--color-correct)' radius={[0, 0, 4, 4]} />
                <Bar dataKey='incorrect' stackId='a' fill='var(--color-incorrect)' radius={[4, 4, 0, 0]} />
              </BarChart>
            </ChartContainer>
            {topSubject ? (
              <div className='flex flex-col items-center gap-0.5 rounded-2xl px-3 py-3 text-center' style={{ backgroundColor: 'var(--color-surface-alt)' }}>
                <span className='text-xs font-semibold' style={{ color: 'var(--color-foreground)' }}>
                  Most accurate in {topSubject.fullSubject}
                </span>
                <span className='text-[11px]' style={{ color: 'var(--color-muted-foreground)' }}>
                  {topSubject.correct} correct · {topSubject.incorrect} incorrect
                </span>
              </div>
            ) : null}
          </>
        ) : (
          <p className='py-4 text-center text-sm' style={{ color: 'var(--color-muted-foreground)' }}>
            No data yet.
          </p>
        )}
      </div>
    </SurfaceCard>
  );
}