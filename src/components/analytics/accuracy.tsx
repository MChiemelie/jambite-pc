import { useMemo } from 'react';
import { Label, PolarAngleAxis, PolarRadiusAxis, RadialBar, RadialBarChart } from 'recharts';
import { SectionHeading, SurfaceCard } from '@/components/jambite/ui';
import { type ChartConfig, ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip } from '@/components/shadcn/chart';

type Props = { totalCorrect: number; totalAttempts: number; totalIncorrect: number };

export default function AccuracyCard({ totalCorrect, totalAttempts, totalIncorrect }: Props) {
  const safeCorrect = Number(totalCorrect) || 0;
  const safeIncorrect = Number(totalIncorrect) || 0;
  const _safeTotal = Number(totalAttempts) || 0;
  const total = safeCorrect + safeIncorrect;
  const correctPct = totalAttempts > 0 ? Math.round((safeCorrect / totalAttempts) * 100) : 0;
  const incorrectPct = totalAttempts > 0 ? Math.round((safeIncorrect / totalAttempts) * 100) : 0;

  const chartConfig = useMemo<ChartConfig>(() => {
    return { correct: { label: 'Correct', color: 'var(--color-chart-2)' }, incorrect: { label: 'Incorrect', color: 'var(--color-chart-3)' } };
  }, []);

  const chartData = useMemo(() => [{ incorrect: safeIncorrect, correct: safeCorrect }], [safeCorrect, safeIncorrect]);

  return (
    <SurfaceCard>
      <div className='flex flex-col justify-between gap-2'>
        <SectionHeading title='Accuracy' subtitle='Your correct and incorrect answers' image='/images/icons/target.png' />
        <ChartContainer config={chartConfig} className='mx-auto aspect-square w-full max-w-60'>
          <RadialBarChart data={chartData} startAngle={180} endAngle={0} innerRadius={80} outerRadius={140}>
            <PolarAngleAxis type='number' domain={[0, total]} tick={false} />
            <ChartLegend content={<ChartLegendContent />} />
            <ChartTooltip
              cursor={false}
              content={({ active, payload }) => {
                if (active && payload?.length) {
                  const d = payload[0].payload;
                  return (
                    <div className='grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl'>
                      <div className='grid gap-1.5 text-muted-foreground'>
                        <div className='flex items-center justify-between gap-4'>
                          <div className='flex items-center gap-2'>
                            <div className='h-2 w-2 rounded-full bg-chart-2' />
                            <span>Correct</span>
                          </div>
                          <span className='font-mono font-medium text-foreground'>{d.correct}</span>
                        </div>
                        <div className='flex items-center justify-between gap-4'>
                          <div className='flex items-center gap-2'>
                            <div className='h-2 w-2 rounded-full bg-chart-3' />
                            <span>Incorrect</span>
                          </div>
                          <span className='font-mono font-medium text-foreground'>{d.incorrect}</span>
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
              <Label
                content={({ viewBox }: any) =>
                  viewBox && typeof viewBox.cx === 'number' && typeof viewBox.cy === 'number' ? (
                    <text x={viewBox.cx} y={viewBox.cy} textAnchor='middle'>
                      <tspan x={viewBox.cx} y={viewBox.cy - 16} className='fill-foreground text-2xl font-bold'>
                        {total.toLocaleString()}
                      </tspan>
                      <tspan x={viewBox.cx} y={viewBox.cy + 4} className='fill-muted-foreground'>
                        {total > 0 ? 'answers' : 'no answers'}
                      </tspan>
                    </text>
                  ) : null
                }
              />
            </PolarRadiusAxis>
            <RadialBar dataKey='correct' fill='var(--color-correct)' stackId='a' cornerRadius={5} className='stroke-transparent stroke-2' />
            <RadialBar dataKey='incorrect' stackId='a' cornerRadius={5} fill='var(--color-incorrect)' className='stroke-transparent stroke-2' />
          </RadialBarChart>
        </ChartContainer>
        <div className='grid grid-cols-2 gap-3 text-sm'>
          <div className='rounded-2xl border p-3.5' style={{ borderColor: '#A7F3D0' }}>
            <div className='mb-1 flex items-center justify-between'>
              <span className='text-[10px] font-medium tracking-wider uppercase' style={{ color: 'var(--color-chart-2)' }}>
                Correct
              </span>
              <div className='flex size-7 items-center justify-center rounded-full text-xs' style={{ backgroundColor: 'var(--color-success-bg)' }}>
                ✓
              </div>
            </div>
            <p className='text-xl font-bold' style={{ color: 'var(--color-chart-2)' }}>
              {safeCorrect.toLocaleString()}
            </p>
            <p className='text-xs' style={{ color: 'var(--color-chart-2)' }}>
              {correctPct}% of attempts
            </p>
          </div>
          <div className='rounded-2xl border p-3.5' style={{ borderColor: '#FECDD3' }}>
            <div className='mb-1 flex items-center justify-between'>
              <span className='text-[10px] font-medium tracking-wider uppercase' style={{ color: 'var(--color-chart-3)' }}>
                Incorrect
              </span>
              <div className='flex size-7 items-center justify-center rounded-full text-xs' style={{ backgroundColor: 'var(--color-danger-bg)' }}>
                ✕
              </div>
            </div>
            <p className='text-xl font-bold' style={{ color: 'var(--color-chart-3)' }}>
              {safeIncorrect.toLocaleString()}
            </p>
            <p className='text-xs' style={{ color: 'var(--color-chart-3)' }}>
              {incorrectPct}% of attempts
            </p>
          </div>
        </div>
      </div>
    </SurfaceCard>
  );
}