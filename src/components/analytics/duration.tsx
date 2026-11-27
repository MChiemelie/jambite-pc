import { CartesianGrid, Line, LineChart, XAxis } from "recharts";
import { SectionHeading, SurfaceCard } from "@/components/jambite/ui";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
} from "@/components/shadcn/chart";

const chartConfig = {
  duration: { label: "Duration", color: "var(--color-chart-2)" },
  score: { label: "Score", color: "var(--color-chart-1)" },
} satisfies ChartConfig;

export default function DurationCard({
  data,
}: {
  data: { metric: string; score: number; duration: number }[];
}) {
  const chartData = data;
  const best = chartData.reduce(
    (prev, curr) => (curr.score > prev.score ? curr : prev),
    chartData[0],
  );

  return (
    <SurfaceCard>
      <div className="flex flex-col gap-8">
        <SectionHeading title="Time" subtitle="Practice Duration" />
        <ChartContainer config={chartConfig}>
          <LineChart
            accessibilityLayer
            data={chartData}
            margin={{ left: 12, right: 12 }}
          >
            <CartesianGrid horizontal={false} />
            <XAxis
              dataKey="metric"
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              interval={0}
              tickFormatter={(value) => value.slice(0, 4)}
            />
            <ChartTooltip
              cursor={false}
              content={({ active, payload }) => {
                if (active && payload?.length) {
                  const d = payload[0].payload;
                  return (
                    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
                      <div className="flex items-center gap-2 font-medium text-foreground">
                        {d.metric}
                      </div>
                      <div className="grid gap-1.5 text-muted-foreground">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-2 rounded-full bg-chart-1" />
                            <span>Score</span>
                          </div>
                          <span className="font-mono font-medium text-foreground">
                            {Math.round(d.score)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-2 rounded-full bg-chart-2" />
                            <span>Duration</span>
                          </div>
                          <span className="font-mono font-medium text-foreground">
                            {Math.round(d.duration)}s
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <ChartLegend content={<ChartLegendContent />} />
            <Line
              dataKey="score"
              type="monotone"
              stroke="var(--color-score)"
              strokeWidth={2}
              dot={false}
            />
            <Line
              dataKey="duration"
              type="monotone"
              stroke="var(--color-duration)"
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ChartContainer>
        <div className="flex flex-col items-center gap-2 text-sm">
          <p className="flex gap-2 text-center leading-none font-medium">
            Your best score of {best.score} was achieved in {best.duration}{" "}
            seconds.
          </p>
          <p className="text-center leading-none text-muted-foreground">
            Earn a higher score faster.
          </p>
        </div>
      </div>
    </SurfaceCard>
  );
}
