import { useMemo } from "react";
import { Pie, PieChart } from "recharts";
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

export default function SubjectsCard({
  data,
}: {
  data: { subject: string; attempts: number; sessions: number }[];
}) {
  const processedData = useMemo(() => {
    const uniqueMap = new Map<
      string,
      { subject: string; attempts: number; sessions: number }
    >();
    data.forEach((item) => {
      const raw = item.subject.trim();
      const key = raw.toLowerCase();
      const display = subjectPathMap[key] || raw;
      const existing = uniqueMap.get(key);
      if (existing) {
        uniqueMap.set(key, {
          ...existing,
          sessions: existing.sessions + item.sessions,
          attempts: existing.attempts + item.attempts,
        });
      } else {
        uniqueMap.set(key, { ...item, subject: display });
      }
    });
    return Array.from(uniqueMap.values()).sort(
      (a, b) => b.sessions - a.sessions,
    );
  }, [data]);

  const chartData = useMemo(() => {
    return processedData.map((item, index) => ({
      ...item,
      fill: `var(--color-chart-${(index % 10) + 1})`,
    }));
  }, [processedData]);

  const chartConfig = useMemo(() => {
    const config: ChartConfig = {
      sessions: { label: "Practices" },
      attempts: { label: "Attempts" },
    };
    processedData.forEach((item, index) => {
      config[item.subject] = {
        label: item.subject,
        color: `var(--color-chart-${(index % 10) + 1})`,
      };
    });
    return config;
  }, [processedData]);

  const mostPracticed = useMemo(() => {
    if (!processedData.length) return null;
    return processedData[0];
  }, [processedData]);

  return (
    <SurfaceCard>
      <div className="flex flex-col gap-4">
        <SectionHeading title="Subjects" subtitle="Most Practiced Subjects" />
        <ChartContainer
          config={chartConfig}
          className="mx-auto aspect-square w-full max-w-60"
        >
          <PieChart>
            <ChartTooltip
              cursor={false}
              content={({ active, payload }) => {
                if (active && payload?.length) {
                  const d = payload[0].payload;
                  return (
                    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
                      <div className="flex items-center gap-2 font-medium text-foreground capitalize">
                        <div
                          className="h-2 w-2 rounded-full"
                          style={{ backgroundColor: d.fill }}
                        />
                        {d.subject}
                      </div>
                      <div className="grid gap-1.5 text-muted-foreground">
                        <div className="flex items-center justify-between gap-4">
                          <span>Practices</span>
                          <span className="font-mono font-medium text-foreground">
                            {d.sessions}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <span>Attempts</span>
                          <span className="font-mono font-medium text-foreground">
                            {d.attempts}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                }
                return null;
              }}
            />
            <Pie data={chartData} dataKey="sessions" outerRadius={60} />
            <Pie
              data={chartData}
              dataKey="attempts"
              innerRadius={70}
              outerRadius={90}
            />
          </PieChart>
        </ChartContainer>
        <div className="flex flex-col gap-2 text-sm">
          <div className="text-center leading-none">
            {mostPracticed?.subject || "None"} is your most practiced subject
          </div>
          {mostPracticed && (
            <div className="text-center leading-none text-muted-foreground">
              with {mostPracticed.sessions}{" "}
              {mostPracticed.sessions > 1 ? "Practices" : "Practice"} &middot;{" "}
              {mostPracticed.attempts}{" "}
              {mostPracticed.attempts > 1 ? "Attempts" : "Attempt"}
            </div>
          )}
        </div>
      </div>
    </SurfaceCard>
  );
}
