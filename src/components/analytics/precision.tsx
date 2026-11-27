import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, XAxis } from "recharts";
import { SectionHeading, SurfaceCard } from "@/components/jambite/ui";
import {
  type ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
} from "@/components/shadcn/chart";

const subjectsList = [
  "Use of English",
  "Mathematics",
  "Commerce",
  "Accounting",
  "Biology",
  "Physics",
  "Chemistry",
  "Lit. In English",
  "Government",
  "Christian Rel. Know",
  "Geography",
  "Economics",
  "Islamic Rel. Know",
  "Civic Education",
  "History",
];
const parameters = [
  "Eng",
  "Math",
  "Com",
  "Acc",
  "Bio",
  "Phy",
  "Chem",
  "Lit",
  "Govt",
  "CRK",
  "Geo",
  "Eco",
  "IRK",
  "Civic",
  "His",
];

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

const chartConfig = {
  correct: { label: "Correct", color: "var(--color-chart-2)" },
  incorrect: { label: "Incorrect", color: "var(--color-chart-3)" },
} satisfies ChartConfig;

export default function PrecisionCard({
  data,
}: {
  data: { subject: string; correct: number; incorrect: number }[];
}) {
  const chartData = useMemo(() => {
    if (!data) return [];
    return data.map((item) => {
      const raw = item.subject.trim();
      const slug = raw.toLowerCase();
      const display = subjectPathMap[slug] || raw;
      const index = subjectsList.indexOf(display);
      const shortName = index !== -1 ? parameters[index] : display.slice(0, 3);
      return { ...item, subject: shortName, fullSubject: display };
    });
  }, [data]);

  if (!data) return null;

  const getTopSubjectByAccuracy = (d: typeof chartData) => {
    const withRatio = d.map((item) => ({
      ...item,
      ratio:
        item.correct + item.incorrect === 0
          ? 0
          : item.correct / (item.correct + item.incorrect),
    }));
    return withRatio.reduce((a, b) => (a.ratio > b.ratio ? a : b));
  };
  const topSubject = getTopSubjectByAccuracy(chartData);

  return (
    <SurfaceCard>
      <div className="flex flex-col gap-8">
        <SectionHeading
          title="Advanced Accuracy"
          subtitle="Accuracy Across Subjects"
        />
        <ChartContainer config={chartConfig}>
          <BarChart
            accessibilityLayer
            data={chartData}
            className="mx-auto aspect-square max-w-64"
          >
            <CartesianGrid vertical={false} />
            <XAxis
              dataKey="subject"
              tickLine={false}
              tickMargin={10}
              axisLine={false}
            />
            <ChartTooltip
              cursor={false}
              content={({ active, payload }) => {
                if (active && payload?.length) {
                  const d = payload[0].payload;
                  return (
                    <div className="grid min-w-32 items-start gap-1.5 rounded-lg border border-border/50 bg-background px-2.5 py-1.5 text-xs shadow-xl">
                      <div className="flex items-center gap-2 font-medium text-foreground">
                        {d.fullSubject}
                      </div>
                      <div className="grid gap-1.5 text-muted-foreground">
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-2 rounded-full bg-chart-2" />
                            <span>Correct</span>
                          </div>
                          <span className="font-mono font-medium text-foreground">
                            {d.correct}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-2 rounded-full bg-chart-3" />
                            <span>Incorrect</span>
                          </div>
                          <span className="font-mono font-medium text-foreground">
                            {d.incorrect}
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
            <Bar
              dataKey="correct"
              stackId="a"
              fill="var(--color-correct)"
              radius={[0, 0, 4, 4]}
            />
            <Bar
              dataKey="incorrect"
              stackId="a"
              fill="var(--color-incorrect)"
              radius={[4, 4, 0, 0]}
            />
          </BarChart>
        </ChartContainer>
        <div className="flex flex-col items-center gap-2 text-center text-sm leading-none">
          <p className="font-medium">
            You are most excellent in {topSubject.fullSubject}
          </p>
          <p className="text-muted-foreground">
            with {topSubject.correct} correct, {topSubject.incorrect} incorrect
            answers
          </p>
        </div>
      </div>
    </SurfaceCard>
  );
}
