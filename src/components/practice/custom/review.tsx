"use client";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Spinner } from "@/components/shadcn/spinner";
import { useAIReviewStream } from "@/contexts/ai";
import {
  useAiReviews,
  useCurrentQuestion,
  usePendingReview,
  usePracticeActions,
  useQuestions,
  useSelectedSubject,
} from "@/stores/practice";

const STATUS_COPY = new Set([
  "You need internet to use AI review.",
  "Sign in to use AI review.",
  "Activate Jambite on this device to use AI review.",
  "Sign in again to use AI review.",
]);

export default function AIReview() {
  const navigate = useNavigate();
  const subject = useSelectedSubject();
  const qIndex = useCurrentQuestion();
  const qId = useQuestions()[subject]?.[qIndex]?.id;
  const existing = useAiReviews()[subject]?.[qId] || "";
  const pending = usePendingReview();
  const { messages, loading } = useAIReviewStream();
  const { setAiReview, setPendingReview } = usePracticeActions();

  const [pendingAssistantCount, setPendingAssistantCount] = useState<
    number | null
  >(null);
  const [animatedContent, setAnimatedContent] = useState("");
  const animationTimeout = useRef<number | null>(null);
  const latestTargetRef = useRef("");
  const isCurrentPending =
    pending?.subject === subject && pending?.questionId === qId;

  const assistantMessages = messages.filter(
    (message) => message.role === "assistant",
  );

  useEffect(() => {
    if (!isCurrentPending) {
      if (pendingAssistantCount !== null) {
        setPendingAssistantCount(null);
      }
      return;
    }

    if (pendingAssistantCount === null) {
      setPendingAssistantCount(assistantMessages.length);
    }
  }, [isCurrentPending, assistantMessages, pendingAssistantCount]);

  const activeAssistantMessage = (() => {
    if (!isCurrentPending) {
      return undefined;
    }

    if (pendingAssistantCount === null) {
      return undefined;
    }

    const sliced = assistantMessages.slice(pendingAssistantCount);
    return sliced[sliced.length - 1];
  })();

  const streamingContent = activeAssistantMessage?.content || "";

  useEffect(() => {
    if (!isCurrentPending) {
      if (animationTimeout.current !== null) {
        window.clearTimeout(animationTimeout.current);
        animationTimeout.current = null;
      }
      latestTargetRef.current = "";
      setAnimatedContent("");
      return;
    }

    latestTargetRef.current = streamingContent || "";

    if (!streamingContent) {
      if (animationTimeout.current !== null) {
        window.clearTimeout(animationTimeout.current);
        animationTimeout.current = null;
      }
      setAnimatedContent("");
      return;
    }

    if (animationTimeout.current !== null) {
      window.clearTimeout(animationTimeout.current);
      animationTimeout.current = null;
    }

    const step = () => {
      let hasMore = false;
      setAnimatedContent((prev) => {
        if (prev === latestTargetRef.current) {
          return prev;
        }

        const remaining = Math.max(
          0,
          latestTargetRef.current.length - prev.length,
        );
        const increment = Math.max(1, Math.round(remaining / 6));
        const nextLength = Math.min(
          latestTargetRef.current.length,
          prev.length + increment,
        );
        const next = latestTargetRef.current.slice(0, nextLength);
        if (next.length < latestTargetRef.current.length) {
          hasMore = true;
        }
        return next;
      });

      if (hasMore) {
        animationTimeout.current = window.setTimeout(step, 32);
      } else {
        animationTimeout.current = null;
      }
    };

    animationTimeout.current = window.setTimeout(step, 40);

    return () => {
      if (animationTimeout.current !== null) {
        window.clearTimeout(animationTimeout.current);
        animationTimeout.current = null;
      }
    };
  }, [isCurrentPending, streamingContent]);

  useEffect(() => {
    const content = activeAssistantMessage?.content || "";
    const isError = content.startsWith("Error:");
    const isStatus = STATUS_COPY.has(content);
    if (!isCurrentPending || loading) return;
    if (!content || isError || isStatus) {
      setPendingReview(null);
      return;
    }

    setAiReview({
      subject,
      questionId: qId,
      review: content,
    });
    setPendingReview(null);
  }, [
    isCurrentPending,
    loading,
    activeAssistantMessage,
    qId,
    subject,
    setAiReview,
    setPendingReview,
  ]);

  if (isCurrentPending) {
    const wrapperClass = `${loading ? "animate-glowing " : ""}flex items-center gap-2 rounded-2xl border border-border bg-card p-2`;
    const displayText =
      animatedContent || streamingContent || "Erudite is thinking";

    return (
      <div className={wrapperClass}>
        <div className="flex gap-1 items-center">
          <p className="md:text-lg whitespace-pre-wrap transition-opacity duration-1000 ease-out text-foreground italic">
            {displayText}
          </p>
          {loading && !streamingContent && <Spinner />}
        </div>
      </div>
    );
  }

  const statusMessage = [...messages]
    .reverse()
    .find((message) => STATUS_COPY.has(message.content));
  const statusAction = statusMessage?.action;

  if (statusMessage) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-2xl border border-border bg-card p-2">
        <p className="text-sm text-foreground">{statusMessage.content}</p>
        {statusAction ? (
          <button
            type="button"
            className="bg-tint min-h-11 rounded-2xl px-3 text-on-tint"
            onClick={() => navigate(statusAction.to)}
          >
            {statusAction.label}
          </button>
        ) : null}
      </div>
    );
  }

  if (existing) {
    return (
      <div className="flex items-center gap-2 rounded-2xl border border-border bg-card p-2">
        <p className="md:text-lg text-foreground">{existing}</p>
      </div>
    );
  }

  return null;
}
