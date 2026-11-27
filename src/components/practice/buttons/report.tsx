"use client";

import { Flag } from "lucide-react";
import { useState } from "react";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/shadcn/dialog";
import { Spinner } from "@/components/shadcn/spinner";
import { useUser } from "@/contexts";
import {
  useCurrentQuestion,
  useQuestions,
  useSelectedSubject,
} from "@/stores/practice";
import type { Question } from "@/types";

export default function Report() {
  const questions = useQuestions();
  const subject = useSelectedSubject();
  const { user } = useUser();

  const currentQuestionsData = questions[subject] ?? [];
  const currentQuestion = useCurrentQuestion();

  const currentQuestionData =
    currentQuestionsData[currentQuestion] || ({} as Question);
  const { id: questionId } = currentQuestionData;

  const [open, setOpen] = useState(false);
  const [reportType, setReportType] = useState<number>(1);
  const [message, setMessage] = useState<string>("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");
  const [success, setSuccess] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const response = await fetch("https://questions.aloc.com.ng/api/r", {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          subject,
          question_id: questionId,
          message,
          full_name: user?.fullname,
          type: reportType,
        }),
      });
      if (!response.ok) {
        throw new Error("Failed to submit report");
      }
      setSuccess(true);
      setTimeout(() => {
        setOpen(false);
        setSuccess(false);
        setMessage("");
        setReportType(1);
      }, 1500);
    } catch (err: any) {
      setError(err.message || "An error occurred");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <button
          className="flex items-center gap-2 rounded-2xl border border-border bg-card p-2 text-sm text-foreground md:text-base"
          type="button"
        >
          <Flag className="h-4 w-4" />
          <span>Report Question</span>
        </button>
      </DialogTrigger>
      <DialogContent className="w-[90%] rounded-2xl bg-card text-foreground sm:max-w-[625px]">
        <DialogHeader>
          <DialogTitle className="text-center text-foreground">
            Report Question
          </DialogTitle>
          <DialogDescription className="text-center text-sm text-muted-foreground md:text-lg">
            We would love to know the exact issue you found with the question.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <div>
            <label
              className="block font-medium text-foreground"
              htmlFor="report_type"
              aria-label="report_type"
            >
              Report Type
              <select
                value={reportType}
                onChange={(e) => setReportType(parseInt(e.target.value, 10))}
                className="w-full rounded-2xl border border-border bg-card p-2 text-foreground"
              >
                <option value={1}>Question</option>
                <option value={2}>Option A</option>
                <option value={3}>Option B</option>
                <option value={4}>Option C</option>
                <option value={5}>Option D</option>
                <option value={6}>Answer</option>
                <option value={7}>Solution</option>
              </select>
            </label>
          </div>
          <div>
            <label
              className="block font-medium text-foreground"
              htmlFor="report_message"
              aria-label="report_message"
            >
              Message (optional)
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                className="w-full rounded-2xl border border-border bg-card p-2 text-foreground"
                placeholder="Describe the issue..."
              />
            </label>
          </div>
          {error && <p className="text-danger-text">{error}</p>}
          {success && (
            <p className="text-tint">Report submitted successfully!</p>
          )}
          <div className="flex w-full justify-between">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="w-20 rounded-2xl border border-border bg-card p-2 text-muted-foreground md:w-40"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="bg-tint w-20 rounded-2xl p-2 text-on-tint md:w-40"
            >
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  Preparing {<Spinner />}
                </span>
              ) : (
                "Submit"
              )}
            </button>
          </div>
        </form>
        <DialogClose />
      </DialogContent>
    </Dialog>
  );
}
