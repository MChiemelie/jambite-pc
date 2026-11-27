import { useMemo } from "react";
import { PolarAngleAxis, RadialBar, RadialBarChart } from "recharts";
import { SectionHeading, SurfaceCard } from "@/components/jambite/ui";
import {
  type ChartConfig,
  ChartContainer,
  ChartTooltip,
} from "@/components/shadcn/chart";

const subjectPathMap: Record<string, string> = {
  english: "Use of English",
  mathematics: "Mathematics",
  commerce: "Commerce",
  accounting: "Accounting",
  biology: "Biology",
  physics: "Physics",
  chemistry: "Chemistry",
  englishlit: "Lit. In English",
  government: "Government",
  crk: "Christian Rel. Know",
  geography: "Geography",
  economics: "Economics",
  irk: "Islamic Rel. Know",
  civiledu: "Civic Education",
  history: "History",
};

export default function ScoresCard({
  data,
}: {
  data: { subject: string; score: number }[];
}) {
  const { chartData, chartConfig } = useMemo(() => {
    const mapped = data.map((item) => {
      const slug = item.subject.trim().toLowerCase();
      const display = subjectPathMap[slug] || item.subject.trim();
      return { subject: display, score: item.score };
    });

    const seen = new Map<string, { subject: string; score: number }>();
    for (const item of mapped) {
      const key = item.subject.toLowerCase();
      const existing = seen.get(key);
      if (!existing || item.score > existing.score) seen.set(key, item);
    }

    const top = Array.from(seen.values())
      .sort((a, b) => b.score - a.score)
      .slice(0, 5);

    const config: ChartConfig = { score: { label: "Score" } };
    const filled = top.map((item, i) => {
      const colorVar = `var(--color-chart-${(i % 10) + 1})`;
      config[item.subject] = { label: item.subject, color: colorVar };
      return { ...item, fill: colorVar };
    });

    return { chartData: filled, chartConfig: config };
  }, [data]);

  const bestSubject = useMemo(() => {
    if (!data.length) return null;
    return data.reduce(
      (best, curr) => (curr.score > best.score ? curr : best),
      data[0],
    );
  }, [data]);

  const averageScore = useMemo(() => {
    if (!data.length) return 0;
    return Math.round(
      data.reduce((acc, curr) => acc + curr.score, 0) / data.length,
    );
  }, [data]);

  return (
    <SurfaceCard>
      <div className="flex flex-col gap-4">
        <SectionHeading title="Scores" subtitle="Score Across Subjects" />
        <ChartContainer
          config={chartConfig}
          className="mx-auto aspect-square w-full max-w-60"
        >
          <RadialBarChart
            data={chartData}
            startAngle={-90}
            endAngle={270}
            innerRadius={20}
            outerRadius={120}
          >
            <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
            <ChartTooltip
              cursor={false}
              content={({ active, payload }) => {
                if (active && payload?.length) {
                  const d = payload[0].payload;
                  return (
                    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
                      <div className="flex items-center gap-2 font-medium text-foreground">
                        <div
                          className="size-2 rounded-full"
                          style={{ backgroundColor: d.fill }}
                        />
                        {d.subject}
                      </div>
                      <div className="flex items-center justify-between gap-4 text-muted-foreground">
                        <span>Score</span>
                        <span className="font-mono font-medium text-foreground">
                          {d.score}
                        </span>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <RadialBar dataKey="score" background cornerRadius={2} />
          </RadialBarChart>
        </ChartContainer>
        <div className="flex flex-col items-center gap-2 text-sm">
          <div className="flex items-center gap-2 leading-none font-medium">
            {bestSubject &&
              `Your best subject is ${subjectPathMap[bestSubject.subject.toLowerCase()] ?? bestSubject.subject} (${bestSubject.score})`}
          </div>
          <div className="leading-none text-muted-foreground">
            Your average score is {averageScore}
          </div>
        </div>
      </div>
    </SurfaceCard>
  );
}
