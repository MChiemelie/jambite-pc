'use client';

import { AIButton, AIReview as AIReviewComponent, Candidate, Feedback, NextQuestionButton, Pagination, PreviousQuestionButton, QuestionBlock, QuestionHeader, TopControls } from '@/components/practice';
import { AIReview as AIProvider } from '@/providers';

export default function Practice() {
  const content = (
    <div className='min-h-screen min-w-full bg-background py-5 text-foreground select-none lg:py-2' style={{ fontFamily: "'Outfit', sans-serif" }}>
      <TopControls />
      <div className='flex flex-col gap-4 p-4 md:flex-row'>
        <div className='w-full rounded-2xl border border-border bg-card'>
          <QuestionHeader />
          <QuestionBlock />
          <div className='flex flex-col gap-8 p-4 md:p-6'>
            <Feedback />
            <AIReviewComponent />
            <div className='mx-auto grid w-full max-w-3xl grid-cols-3 gap-3 lg:mx-0'>
              <PreviousQuestionButton />
              <NextQuestionButton />
              <AIButton />
            </div>
            <Pagination />
          </div>
        </div>
        <Candidate />
      </div>
      <h1 className='sr-only'>Take your time to study and attempt all questions.</h1>
    </div>
  );

  return <AIProvider>{content}</AIProvider>;
}