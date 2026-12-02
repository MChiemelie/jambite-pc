'use client';

import { Spinner } from '@/components/shadcn/spinner';
import { useUser } from '@/contexts';
import { useAIReviewStream } from '@/contexts/ai';
import { useAiReviews, useCurrentQuestion, usePracticeActions, useQuestions, useSelectedAnswers, useSelectedSubject, useSubmitted } from '@/stores/practice';
import { cn } from '@/utilities';
export default function AIButton() {
  const submitted = useSubmitted();
  const { user } = useUser();
  const qIndex = useCurrentQuestion();
  const subject = useSelectedSubject();
  const qs = useQuestions()[subject] || [];
  const q = qs[qIndex];
  const selected = useSelectedAnswers()[q?.id] || '(The User did not select any answer)';
  const existing = useAiReviews()[subject]?.[q?.id] || '';
  const { submitNewMessage, loading } = useAIReviewStream();
  const { setPendingReview } = usePracticeActions();

  if (!submitted || !user || !q) {
    return null;
  }

  const handleClick = (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || existing) return;

    setPendingReview({ subject, questionId: q.id });

    const prompt = `Question: ${q.question} Selected Answer: ${selected} Correct Answer: ${q.answer} Options: ${Object.entries(q.option || {})
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ')} Context: ${q.section}`;

    submitNewMessage(prompt);
  };

  const isDisabled = !!existing || loading;

  return (
    <button onClick={handleClick} type='submit' disabled={isDisabled} className={cn('col-span-1 h-full w-full rounded-2xl bg-tint py-1 text-sm text-on-tint md:text-lg')}>
      {existing ? (
        'AI Answered'
      ) : loading ? (
        <span className='inline-flex items-center gap-2'>
          Asking AI <Spinner />
        </span>
      ) : (
        'Ask AI'
      )}
    </button>
  );
}