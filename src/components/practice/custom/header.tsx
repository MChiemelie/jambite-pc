'use client';

import { KeyboardShortcutsDialog } from './tips';
import { useCurrentQuestion, useSelectedSubject } from '@/stores/practice';

export default function QuestionHeader() {
  const currentQuestion = useCurrentQuestion();
  const selectedSubject = useSelectedSubject();

  return (
    <header className='flex flex-col items-center justify-between gap-4 p-4 sm:flex-row sm:items-start md:p-6'>
      <div className='flex flex-col gap-1'>
        <p className='text-center font-semibold text-tint uppercase'>{selectedSubject}</p>
        <p className='text-center text-muted-foreground sm:text-justify'>Question {currentQuestion + 1}</p>
      </div>
      <KeyboardShortcutsDialog />
    </header>
  );
}