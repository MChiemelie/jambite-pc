"use client";

import { Spinner } from "@/components/shadcn/spinner";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/shadcn/tooltip";
import { useUser } from "@/contexts";
import { useAIReviewStream } from "@/contexts/ai";
import { useOnlineStatus } from "@/hooks/use-online-status";
import { useActivationStore } from "@/stores/activation";
import {
  useAiReviews,
  useCurrentQuestion,
  usePracticeActions,
  useQuestions,
  useSelectedAnswers,
  useSelectedSubject,
  useSubmitted,
} from "@/stores/practice";
import { cn } from "@/utilities";
export default function AIButton() {
  const submitted = useSubmitted();
  const { user } = useUser();
  const qIndex = useCurrentQuestion();
  const subject = useSelectedSubject();
  const qs = useQuestions()[subject] || [];
  const q = qs[qIndex];
  const selected =
    useSelectedAnswers()[q?.id] || "(The User did not select any answer)";
  const existing = useAiReviews()[subject]?.[q?.id] || "";
  const { submitNewMessage, loading } = useAIReviewStream();
  const { setPendingReview } = usePracticeActions();
  const isOnline = useOnlineStatus();
  const { isActivated } = useActivationStore.getState();
  const hasAI = isActivated;

  if (!submitted || !user || !q) {
    return null;
  }

  const handleClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || existing || !isOnline || !hasAI) {
      return;
    }

    setPendingReview({ subject, questionId: q.id });

    const prompt = `Question: ${q.question} Selected Answer: ${selected} Correct Answer: ${q.answer} Options: ${Object.entries(
      q.option || {},
    )
      .map(([k, v]) => `${k}: ${v}`)
      .join(", ")} Context: ${q.section}`;

    submitNewMessage(prompt);
  };

  const isDisabled = !!existing || loading || !isOnline || !hasAI;

  const Button = (
    <button
      onClick={handleClick}
      type="submit"
      disabled={isDisabled}
      className={cn(
        "bg-tint col-span-1 w-full h-full rounded-2xl py-1 text-sm text-on-tint md:text-lg",
        (!isOnline || !hasAI) && "opacity-50 cursor-not-allowed",
      )}
    >
      {existing ? (
        "AI Answered"
      ) : loading ? (
        <span className="inline-flex gap-2 items-center">
          Asking AI <Spinner />
        </span>
      ) : (
        "Ask AI"
      )}
    </button>
  );

  if (!isOnline || !hasAI) {
    return (
      <TooltipProvider>
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <span className="col-span-1 cursor-not-allowed">{Button}</span>
          </TooltipTrigger>
          <TooltipContent>
            <p>
              {!isOnline
                ? "This needs internet connection"
                : "AI is not enabled"}
            </p>
          </TooltipContent>
        </Tooltip>
      </TooltipProvider>
    );
  }

  return Button;
}
