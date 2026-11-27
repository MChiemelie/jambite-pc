import {
  Label,
  PolarAngleAxis,
  PolarRadiusAxis,
  RadialBar,
  RadialBarChart,
} from "recharts";
import { SectionHeading, SurfaceCard } from "@/components/jambite/ui";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
} from "@/components/shadcn/chart";

export default function AttemptsCard({
  totalAttempts,
  totalQuestions,
}: {
  totalAttempts: number;
  totalQuestions: number;
}) {
  const safeMax = Math.max(totalQuestions, 1);
  const attemptRate =
    totalQuestions > 0 ? (totalAttempts / totalQuestions) * 100 : 0;
  const chartConfig = {
    totalAttempts: { label: "Total Attempts" },
    attempts: { label: "attempts", color: "var(--color-chart-1)" },
  } satisfies ChartConfig;
  const chartData = [
    { name: "attempts", totalAttempts, fill: "var(--color-chart-1)" },
  ];

  return (
    <SurfaceCard>
      <div className="flex flex-col gap-4">
        <SectionHeading title="Attempts" subtitle="Total Attempted Questions" />
        <ChartContainer
          config={chartConfig}
          className="mx-auto aspect-square w-full max-w-60"
        >
          <RadialBarChart
            data={chartData}
            startAngle={90}
            endAngle={-270}
            innerRadius={80}
            outerRadius={120}
          >
            <PolarAngleAxis type="number" domain={[0, safeMax]} tick={false} />
            <ChartTooltip
              cursor={false}
              content={({ active, payload }) => {
                if (active && payload?.length) {
                  const d = payload[0].payload;
                  return (
                    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
                      <div className="flex items-center gap-2 font-medium text-foreground">
                        <div className="h-2 w-2 rounded-full bg-chart-1" />
                        Attempts
                      </div>
                      <div className="grid gap-1.5 text-muted-foreground">
                        <div className="flex items-center justify-between gap-4">
                          <span>Total</span>
                          <span className="font-mono font-medium text-foreground">
                            {d.totalAttempts}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span>Rate</span>
                          <span className="font-mono font-medium text-foreground">
                            {attemptRate.toFixed(1)}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <RadialBar dataKey="totalAttempts" background cornerRadius={2} />
            <PolarRadiusAxis tick={false} tickLine={false} axisLine={false}>
              <Label
                content={({ viewBox }) => {
                  if (viewBox && "cx" in viewBox && "cy" in viewBox) {
                    return (
                      <text
                        x={viewBox.cx}
                        y={viewBox.cy}
                        textAnchor="middle"
                        dominantBaseline="middle"
                      >
                        <tspan
                          x={viewBox.cx}
                          y={viewBox.cy}
                          className="fill-foreground text-4xl font-bold"
                        >
                          {totalAttempts.toLocaleString()}
                        </tspan>
                        <tspan
                          x={viewBox.cx}
                          y={(viewBox.cy || 0) + 24}
                          className="fill-muted-foreground"
                        >
                          attempts
                        </tspan>
                      </text>
                    );
                  }
                }}
              />
            </PolarRadiusAxis>
          </RadialBarChart>
        </ChartContainer>
        <div className="flex flex-col items-center gap-2 text-center text-sm">
          <div className="flex items-center gap-2 leading-none font-medium">
            You attempted {attemptRate.toFixed()}% of {totalQuestions} questions
          </div>
          <div className="leading-none text-muted-foreground">
            You attempted {totalAttempts} questions
          </div>
        </div>
      </div>
    </SurfaceCard>
  );
}
