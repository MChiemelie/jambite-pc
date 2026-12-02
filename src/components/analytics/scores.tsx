import { Award } from 'lucide-react';
import { useMemo } from 'react';
import { PolarAngleAxis, RadialBar, RadialBarChart } from 'recharts';
import { SectionHeading, SurfaceCard } from '@/components/jambite/ui';
import { type ChartConfig, ChartContainer, ChartTooltip } from '@/components/shadcn/chart';
import { getDisplaySubject } from '@/helpers/format';

export default function ScoresCard({ data }: { data: { subject: string; score: number }[] }) {
  const { chartData, chartConfig } = useMemo(() => {
    const seen = new Map<string, { subject: string; score: number }>();
    for (const item of data) {
      const display = getDisplaySubject(item.subject);
      const key = display.toLowerCase();
      const existing = seen.get(key);
      if (!existing || item.score > existing.score) {
        seen.set(key, { subject: display, score: item.score });
      }
    }
    const top = Array.from(seen.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);
    const config: ChartConfig = { score: { label: 'Score' } };
    const filled = top.map((item, i) => {
      const colorVar = `var(--color-chart-${(i % 10) + 1})`;
      config[item.subject] = { label: item.subject, color: colorVar };
      return { ...item, fill: colorVar };
    });
    return { chartData: filled, chartConfig: config };
  }, [data]);

  const topScores = data.slice(0, 5);
  const bestSubject = topScores.length ? topScores.reduce((a, b) => (a.score > b.score ? a : b)) : null;
  const avgScore = topScores.length ? Math.round(topScores.reduce((sum, item) => sum + item.score, 0) / topScores.length) : 0;

  return (
    <SurfaceCard>
      <div className='flex flex-col gap-4'>
        <SectionHeading title='Subject scores' subtitle='Your score in each subject' image='/images/icons/tick.png' />
        {chartData.length > 0 ? (
          <>
            <ChartContainer config={chartConfig} className='mx-auto aspect-square w-full max-w-60'>
              <RadialBarChart data={chartData} startAngle={-90} endAngle={270} innerRadius={20} outerRadius={120}>
                <PolarAngleAxis type='number' domain={[0, 100]} tick={false} />
                <ChartTooltip
                  cursor={false}
                  content={({ active, payload }) => {
                    if (active && payload?.length) {
                      const d = payload[0].payload;
                      return (
                        <div className='grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl'>
                          <div className='flex items-center gap-2 font-medium text-foreground'>
                            <div className='size-2 rounded-full' style={{ backgroundColor: d.fill }} />
                            {d.subject}
                          </div>
                          <div className='flex items-center justify-between gap-4 text-muted-foreground'>
                            <span>Score</span>
                            <span className='font-mono font-medium text-foreground'>{d.score}</span>
                          </div>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
                <RadialBar dataKey='score' background cornerRadius={2} />
              </RadialBarChart>
            </ChartContainer>

            <div className='flex flex-col gap-2.5 pt-2'>
              {chartData.map((item) => (
                <div key={item.subject} className='flex items-center gap-2.5 rounded-xl px-3 py-2.5' style={{ backgroundColor: 'var(--color-surface-alt)' }}>
                  <span className='size-2.5 rounded-full' style={{ backgroundColor: item.fill }} />
                  <span className='flex-1 truncate text-xs font-medium' style={{ color: 'var(--color-foreground)' }}>
                    {item.subject}
                  </span>
                  <div className='h-1.5 w-16 overflow-hidden rounded-full' style={{ backgroundColor: 'var(--color-track)' }}>
                    <div className='h-full rounded-full' style={{ width: `${Math.min(item.score, 100)}%`, backgroundColor: item.fill }} />
                  </div>
                  <span className='rounded-lg px-2 py-0.5 text-xs font-bold' style={{ backgroundColor: `${item.fill}20`, color: item.fill }}>
                    {item.score}%
                  </span>
                </div>
              ))}
            </div>

            <div className='flex items-center justify-between gap-2 rounded-2xl px-3 py-3 text-xs' style={{ backgroundColor: 'var(--color-surface-alt)' }}>
              <span className='flex items-center gap-2' style={{ color: 'var(--color-foreground)' }}>
                <Award size={16} style={{ color: 'var(--color-tint-text)' }} />
                Top: <strong>{bestSubject ? getDisplaySubject(bestSubject.subject) : 'N/A'}</strong>
              </span>
              <span style={{ color: 'var(--color-muted-foreground)' }}>
                Avg Score: <strong style={{ color: 'var(--color-foreground)' }}>{avgScore}%</strong>
              </span>
            </div>
          </>
        ) : (
          <p className='py-4 text-center text-sm' style={{ color: 'var(--color-muted-foreground)' }}>
            No scores yet.
          </p>
        )}
      </div>
    </SurfaceCard>
  );
}