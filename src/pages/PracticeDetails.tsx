import { format } from "date-fns";
import { CheckCheck, CheckCircle, Target, Timer } from "lucide-react";
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { LoadingBlock, SurfaceCard } from "@/components/jambite/ui";
import { Badge } from "@/components/shadcn/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/shadcn/table";
import { getPracticeById, getPracticePerformances } from "@/services/practice";
import { cn } from "@/utilities";

const subjectPathMap: Record<string, string> = {
  english: "English",
  mathematics: "Mathematics",
  commerce: "Commerce",
  accounting: "Accounting",
  biology: "Biology",
  physics: "Physics",
  chemistry: "Chemistry",
  englishlit: "Lit. In English",
  government: "Government",
  crk: "Christian Rel. Know.",
  geography: "Geography",
  economics: "Economics",
  irk: "Islamic Rel. Know.",
  civiledu: "Civic Education",
  history: "History",
};

export default function PracticeDetailsPage() {
  const { id } = useParams<{ id: string }>();
  const [practice, setPractice] = useState<any>(null);
  const [performances, setPerformances] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!id) return;
    const load = async () => {
      try {
        const p = await getPracticeById(id);
        const perfs = await getPracticePerformances(id);
        setPractice(p);
        setPerformances(perfs);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [id]);

  if (loading) return <LoadingBlock label="Loading practice details..." />;

  if (!practice) {
    return (
      <div className="flex h-full items-center justify-center p-8 text-center text-muted-foreground">
        Practice not found.
      </div>
    );
  }

  const minutes = Math.floor(practice.duration / 60);
  const seconds = practice.duration % 60;
  const accuracy =
    practice.totalAttempts > 0
      ? Math.round((practice.totalCorrect / practice.totalAttempts) * 100)
      : 0;

  const metricCards = [
    {
      title: "Total Score",
      iconName: CheckCheck,
      iconClassName: "text-yellow-500 dark:text-yellow-300",
      content: (
        <>
          <div className="text-2xl font-bold">{practice.totalScore}</div>
          <p className="text-xs text-muted-foreground">
            {practice.totalQuestions} questions attempted
          </p>
        </>
      ),
    },
    {
      title: "Accuracy",
      iconName: Target,
      iconClassName: "text-red-500 dark:text-red-300",
      content: (
        <>
          <div className="text-2xl font-bold">{accuracy}%</div>
          <p className="text-xs text-muted-foreground">
            {practice.totalCorrect} correct answers
          </p>
        </>
      ),
    },
    {
      title: "Duration",
      iconName: Timer,
      iconClassName: "text-orange-500 dark:text-orange-300",
      content: (
        <>
          <div className="text-2xl font-bold">
            {minutes}m {seconds}s
          </div>
          <p className="text-xs text-muted-foreground">
            {format(new Date(practice.timestamp), "MMM dd, yyyy")}
          </p>
        </>
      ),
    },
    {
      title: "Status",
      iconName: CheckCircle,
      iconClassName: "text-green-500 dark:text-green-300",
      content: (
        <>
          <p className="text-2xl font-bold">
            {practice.completed ? "Completed" : "Incomplete"}
          </p>
          <p className="text-xs text-muted-foreground">
            You completed this practice
          </p>
        </>
      ),
    },
  ];

  return (
    <div
      className="mx-auto flex w-full animate-in flex-col gap-6 p-6 duration-500 fade-in"
      style={{ maxWidth: 960 }}
    >
      <div className="flex flex-col gap-1">
        <h1 className="text-3xl font-semibold tracking-tight">
          Practice Analysis
        </h1>
        <p className="text-muted-foreground">
          Detailed breakdown of your practice session
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {metricCards.map((item) => {
          const Icon = item.iconName;
          return (
            <SurfaceCard key={item.title}>
              <div className="flex flex-col gap-3">
                <div className="flex flex-row items-center justify-between">
                  <p className="text-sm font-medium text-muted-foreground">
                    {item.title}
                  </p>
                  <Icon className={cn("h-6 w-6", item.iconClassName)} />
                </div>
                {item.content}
              </div>
            </SurfaceCard>
          );
        })}
      </div>

      <SurfaceCard>
        <div className="flex flex-col gap-4">
          <div>
            <p className="text-lg font-semibold">
              Subject Performance Breakdown
            </p>
            <p className="text-sm text-muted-foreground">
              Detailed stats per subject
            </p>
          </div>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Subject</TableHead>
                <TableHead className="text-center">Score</TableHead>
                <TableHead className="text-center">
                  Correct / Attempts
                </TableHead>
                <TableHead className="text-right">Accuracy</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {performances.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={4} className="h-24 text-center">
                    No detailed subject data available.
                  </TableCell>
                </TableRow>
              ) : (
                performances.map((perf: any) => {
                  const perfAccuracy =
                    perf.attempts > 0
                      ? Math.round((perf.correct / perf.attempts) * 100)
                      : 0;
                  const displaySubject =
                    subjectPathMap[perf.subject] || perf.subject;
                  return (
                    <TableRow key={perf.subject}>
                      <TableCell className="font-medium">
                        <p>{displaySubject}</p>
                        <div className="text-xs text-muted-foreground">
                          {perf.totalQuestions} questions
                        </div>
                      </TableCell>
                      <TableCell className="text-center font-bold">
                        {perf.score}
                      </TableCell>
                      <TableCell className="text-center">
                        <Badge variant="outline">
                          {perf.correct} / {perf.attempts}
                        </Badge>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex items-center justify-end gap-2">
                          <span className="font-bold">{perfAccuracy}%</span>
                          <div className="h-2 w-16 overflow-hidden rounded-full bg-muted">
                            <div
                              className={cn(
                                "h-full transition-all rounded-full",
                                perfAccuracy >= 70
                                  ? "bg-green-500"
                                  : perfAccuracy >= 40
                                    ? "bg-yellow-500"
                                    : "bg-red-500",
                              )}
                              style={{ width: `${perfAccuracy}%` }}
                            />
                          </div>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </div>
      </SurfaceCard>

      {practice.feedback && (
        <SurfaceCard>
          <div className="flex flex-col gap-3">
            <p className="text-lg font-semibold">Feedback</p>
            <p className="text-sm text-muted-foreground">{practice.feedback}</p>
          </div>
        </SurfaceCard>
      )}
    </div>
  );
}
