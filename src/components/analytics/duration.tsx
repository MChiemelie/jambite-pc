import { CartesianGrid, Line, LineChart, XAxis } from 'recharts';
import { SectionHeading, SurfaceCard } from '@/components/jambite/ui';
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip } from '@/components/shadcn/chart';
import { formatSpeed } from '@/helpers/format';

import type { Practice } from '@/types';

const chartConfig = { duration: { label: 'Time', color: 'var(--color-chart-2)' }, score: { label: 'Score', color: 'var(--color-chart-1)' } } satisfies ChartConfig;

export default function DurationCard({ data, highestScore }: { data: { metric: string; score: number; duration: number }[]; highestScore?: Practice }) {
  const best = data.length ? data.reduce((prev, curr) => (curr.score > prev.score ? curr : prev)) : null;

  return (
    <SurfaceCard>
      <div className='flex flex-col gap-4'>
        <SectionHeading title='Time' subtitle='Score and time' image='/images/icons/clock.png' />
        {data.length > 0 ? (
          <>
            <ChartContainer config={chartConfig} className='min-h-72 w-full'>
              <LineChart accessibilityLayer data={data} margin={{ left: 12, right: 12 }}>
                <CartesianGrid horizontal={false} />
                <XAxis dataKey='metric' tickLine={false} axisLine={false} tickMargin={8} interval={0} tickFormatter={(value) => value.slice(0, 4)} />
                <ChartTooltip
                  cursor={false}
                  content={({ active, payload }) => {
                    if (active && payload?.length) {
                      const d = payload[0].payload;
                      return (
                        <div className='grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl'>
                          <div className='font-medium text-foreground'>{d.metric}</div>
                          <div className='grid gap-1.5 text-muted-foreground'>
                            <div className='flex items-center justify-between gap-4'>
                              <span className='flex items-center gap-2'>
                                <span className='size-2 rounded-full bg-chart-1' />
                                Score
                              </span>
                              <span className='font-mono font-medium text-foreground'>{Math.round(d.score)}</span>
                            </div>
                            <div className='flex items-center justify-between gap-4'>
                              <span className='flex items-center gap-2'>
                                <span className='size-2 rounded-full bg-chart-2' />
                                Time
                              </span>
                              <span className='font-mono font-medium text-foreground'>{Math.round(d.duration)}s</span>
                            </div>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <ChartLegend content={<ChartLegendContent />} />
                <Line dataKey='score' type='monotone' stroke='var(--color-score)' strokeWidth={2} dot={false} />
                <Line dataKey='duration' type='monotone' stroke='var(--color-duration)' strokeWidth={2} dot={false} />
              </LineChart>
            </ChartContainer>
            {best ? (
              <div className='rounded-2xl px-3 py-3 text-center text-xs' style={{ backgroundColor: 'var(--color-surface-alt)', color: 'var(--color-foreground)' }}>
                Best: {Math.round(best.score)} points at {formatSpeed(highestScore?.totalAttempts ?? 0, best.duration)}.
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