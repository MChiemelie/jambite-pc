import { ChevronDown, ChevronUp, History } from "lucide-react";
import { useState } from "react";
import { EmptyState, ProgressBar, SurfaceCard } from "@/components/jambite/ui";
import type { Practice } from "@/types";

function formatDateTime(dateStr?: string) {
  if (!dateStr) return "Unknown date";
  const d = new Date(dateStr);
  return Number.isNaN(d.getTime())
    ? "Unknown date"
    : d.toLocaleDateString("en-US", {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
}

function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

function truncateText(text: string, max: number) {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}...`;
}

function PracticeHistoryItem({ practice }: { practice: Practice }) {
  const [expanded, setExpanded] = useState(false);
  const scoreRate =
    practice.totalAttempts > 0
      ? Math.round((practice.totalCorrect / practice.totalAttempts) * 100)
      : 0;

  return (
    <SurfaceCard>
      <div className="flex flex-col gap-3">
        <div className="flex flex-row items-start justify-between gap-3">
          <div className="flex-1 space-y-1">
            <p className="text-lg font-semibold text-foreground">
              {practice.completed ? "Completed session" : "Saved session"}
            </p>
            <p className="text-sm text-muted-foreground">
              {formatDateTime(practice.createdAt || practice.timestamp)}
            </p>
          </div>
          <div className="items-end text-right">
            <p className="text-[26px] font-bold text-foreground">
              {practice.totalScore}
            </p>
            <p className="text-xs text-muted-foreground">score</p>
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex flex-row items-center justify-between">
            <span className="text-sm font-medium text-muted-foreground">
              {practice.totalCorrect}/{practice.totalAttempts} correct attempts
            </span>
            <span className="text-sm text-muted-foreground">
              {scoreRate}% accuracy
            </span>
          </div>
          <ProgressBar
            value={practice.totalCorrect}
            max={Math.max(practice.totalAttempts, 1)}
          />
        </div>

        <div className="flex flex-row flex-wrap gap-3">
          <div className="min-w-[47%] flex-1 rounded-2xl bg-muted p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Duration
            </p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {formatDuration(practice.duration)}
            </p>
          </div>
          <div className="min-w-[47%] flex-1 rounded-2xl bg-muted p-4">
            <p className="text-xs uppercase tracking-wider text-muted-foreground">
              Questions
            </p>
            <p className="mt-1 text-base font-semibold text-foreground">
              {practice.totalQuestions}
            </p>
          </div>
        </div>

        {practice.feedback ? (
          <div className="space-y-3">
            <button
              type="button"
              onClick={() => setExpanded((c) => !c)}
              className="flex w-full flex-row items-center justify-between rounded-2xl border border-border px-4 py-3 transition-opacity hover:opacity-80"
            >
              <span className="text-sm font-semibold text-foreground">
                {expanded ? "Hide feedback" : "Show feedback"}
              </span>
              {expanded ? (
                <ChevronUp className="size-4 text-foreground" />
              ) : (
                <ChevronDown className="size-4 text-foreground" />
              )}
            </button>

            <div className="rounded-2xl bg-warning/10 p-4">
              <p className="text-sm leading-6 text-warning-foreground">
                {expanded
                  ? practice.feedback
                  : truncateText(practice.feedback, 120)}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </SurfaceCard>
  );
}

function HistoryEmpty() {
  return (
    <EmptyState
      icon={History}
      title="No practice history yet"
      description="Your completed sessions will appear here once you start practicing."
    />
  );
}

export function PracticeHistoryTable({ practices }: { practices: Practice[] }) {
  if (!practices || practices.length === 0) {
    return <HistoryEmpty />;
  }

  return (
    <div className="grid grid-cols-3 gap-4">
      {practices.map((p) => (
        <PracticeHistoryItem key={p.practiceId} practice={p} />
      ))}
    </div>
  );
}
