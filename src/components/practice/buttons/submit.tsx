"use client";

import confetti from "canvas-confetti";
import { useCallback, useEffect, useRef, useState } from "react";
import { useKey } from "react-use";
import { toast } from "sonner";
import { Results, UnattemptedSummary } from "@/components/practice";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn/dialog";
import { Spinner } from "@/components/shadcn/spinner";
import {
  isTypingTarget,
  usePracticeActions,
  usePracticeError,
  useSubmitPopup,
  useSubmitted,
  useTimeEnd,
} from "@/stores/practice";

export default function SubmitButton() {
  const submitted = useSubmitted();
  const timeEnd = useTimeEnd();
  const open = useSubmitPopup();
  const storeError = usePracticeError();
  const { setSubmitPopup, submitPractice } = usePracticeActions();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const celebrationTimeouts = useRef<number[]>([]);
  const hasCelebrated = useRef(false);

  type ConfettiOptions = NonNullable<Parameters<typeof confetti>[0]>;

  const fireConfetti = useCallback(() => {
    const defaults = {
      origin: { y: 0.6 },
      spread: 75,
      ticks: 220,
      gravity: 0.9,
      zIndex: 2000,
    } satisfies ConfettiOptions;

    const schedule = (fn: () => void, delay: number) => {
      const timeoutId = window.setTimeout(() => {
        fn();
      }, delay);
      celebrationTimeouts.current.push(timeoutId);
    };

    const burst = (particleCount: number, opts: Partial<ConfettiOptions>) => {
      void confetti({ ...defaults, ...opts, particleCount });
    };

    const runSequence = (offset: number) => {
      schedule(() => burst(180, { startVelocity: 56 }), offset);
      schedule(
        () =>
          burst(140, {
            angle: 60,
            spread: 65,
            origin: { x: 0.2, y: 0.55 },
          }),
        offset + 160,
      );
      schedule(
        () =>
          burst(140, {
            angle: 120,
            spread: 65,
            origin: { x: 0.8, y: 0.55 },
          }),
        offset + 160,
      );
      schedule(() => burst(150, { spread: 95, decay: 0.92 }), offset + 360);
      schedule(
        () => burst(130, { scalar: 0.95, origin: { y: 0.62 } }),
        offset + 560,
      );
      schedule(() => burst(170, { spread: 130, decay: 0.88 }), offset + 760);
    };

    runSequence(0);
    schedule(() => runSequence(900), 900);
  }, []);

  useEffect(() => {
    if (submitted && !hasCelebrated.current) {
      hasCelebrated.current = true;
      fireConfetti();
    }

    if (!submitted) {
      hasCelebrated.current = false;
      for (const id of celebrationTimeouts.current) {
        window.clearTimeout(id);
      }
      celebrationTimeouts.current = [];
    }
  }, [submitted, fireConfetti]);

  useEffect(() => {
    return () => {
      for (const id of celebrationTimeouts.current) {
        window.clearTimeout(id);
      }
      celebrationTimeouts.current = [];
    };
  }, []);

  const submit = async () => {
    try {
      setLoading(true);
      setError(null);
      await submitPractice();
      toast.success("Practice submitted successfully!");
    } catch (err) {
      const msg = "Failed to submit practice. Please try again.";
      setError(msg);
      toast.error(msg);
      console.error("Submit error:", err);
    } finally {
      setLoading(false);
    }
  };

  const openPopup = () => {
    if (!submitted) {
      setSubmitPopup(true);
    }
  };

  const closePopup = () => {
    setSubmitPopup(false);
  };

  const handleConfirm = () => {
    if (open && !submitted && !loading) {
      submit();
    }
  };

  useKey(
    (e: KeyboardEvent) =>
      !isTypingTarget(e.target) && e.key.toLowerCase() === "s",
    openPopup,
    undefined,
    [openPopup],
  );
  useKey(
    (e: KeyboardEvent) =>
      !isTypingTarget(e.target) && e.key.toLowerCase() === "e",
    openPopup,
    undefined,
    [openPopup],
  );
  useKey(
    (e: KeyboardEvent) =>
      !isTypingTarget(e.target) && e.key.toLowerCase() === "y",
    handleConfirm,
    undefined,
    [handleConfirm, loading],
  );

  const title = timeEnd
    ? "⌛Your time is up!"
    : submitted
      ? "🥳Practice Submitted Successfully!"
      : "Confirm Submission";

  const image = timeEnd
    ? "/assets/time-up.svg"
    : submitted && "/images/icons/ribbon.png";

  const description = submitted
    ? "Congratulations! Your Practice has been submitted successfully."
    : "Are you sure you want to submit? Press Y to confirm or N to cancel.";

  return (
    <Dialog open={open} onOpenChange={setSubmitPopup}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={
            submitted
              ? "View results"
              : "End exam — open confirmation (Shortcut: S)"
          }
          className={`min-h-11 w-28 rounded-2xl p-2 text-base ${submitted ? "border border-border bg-card" : "bg-tint text-on-tint"}`}
        >
          {submitted ? "Results" : "End Exam"}
        </button>
      </DialogTrigger>

      <DialogContent className="mx-auto flex w-[90%] flex-col items-center gap-2 bg-card text-foreground p-4 md:p-8 max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          {image && (
            <img
              src={image}
              alt={submitted ? "Success" : "Time's up"}
              width={1000}
              height={100}
              className="h-auto w-1/2 mx-auto"
            />
          )}
          <DialogTitle className="w-full text-center text-xl font-bold sm:text-2xl md:text-3xl lg:text-4xl">
            {title}
          </DialogTitle>
          <DialogDescription className="text-center text-muted-foreground">
            {description}
          </DialogDescription>
        </DialogHeader>

        {(error ?? storeError) && (
          <div className="w-full rounded-2xl border border-danger-text bg-danger-bg p-3 text-center text-danger-text">
            {error ?? storeError}
          </div>
        )}

        {submitted ? <Results /> : <UnattemptedSummary />}

        {!submitted && (
          <div className="mt-4 flex w-full justify-between">
            <button
              type="submit"
              disabled={loading}
              className={`min-h-11 w-28 rounded-2xl p-2 text-base text-on-tint sm:w-32 ${loading ? "cursor-not-allowed bg-muted" : "bg-tint"}`}
              onClick={submit}
              aria-label="Confirm submission (Shortcut: Y)"
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  Submitting {<Spinner />}
                </span>
              ) : (
                "Yes, Submit"
              )}
            </button>

            <button
              type="button"
              disabled={loading}
              className="bg-muted min-h-11 w-28 rounded-2xl p-2 text-base text-foreground sm:w-32"
              onClick={closePopup}
              aria-label="Cancel submission (Shortcut: N)"
            >
              Cancel
            </button>
          </div>
        )}

        {submitted && (
          <div className="flex justify-center text-sm sm:text-base">
            <button
              type="button"
              className="bg-tint min-h-11 w-32 rounded-2xl p-2 text-on-tint"
              onClick={closePopup}
            >
              Review
            </button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
