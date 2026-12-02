'use client';

import { subjectPathMap } from '@/data/subjects';
import { useUnattemptedQuestions } from '@/stores/practice';

export default function UnattemptedSummary() {
  const unattemptedQuestions = useUnattemptedQuestions();

  const totalUnattempted = Object.values(unattemptedQuestions).flat().length;

  return (
    <>
      {totalUnattempted > 0 ? (
        <>
          <p className='block w-full text-center text-muted-foreground'>You still have {totalUnattempted} unattempted question(s).</p>
          <table className='mt-2 w-full table-auto'>
            <thead>
              <tr className='border-b border-border'>
                <th className='px-2 py-2 font-medium text-muted-foreground md:px-4'>Subject</th>
                <th className='px-2 py-2 font-medium text-muted-foreground md:px-4'>Unattempted</th>
              </tr>
            </thead>
            <tbody>
              {Object.keys(unattemptedQuestions).map((subject) => (
                <tr key={subject} className='border-b border-border'>
                  <td className='px-2 py-2 text-xs font-semibold text-foreground sm:text-sm md:px-4 md:text-base'>{subjectPathMap[subject] || subject}</td>
                  <td className='px-2 py-2 text-center text-xs text-muted-foreground sm:text-sm md:px-4 md:text-base'>{unattemptedQuestions[subject]?.length || 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : (
        <p className='text-center text-xs text-muted-foreground sm:text-sm md:text-base'>Ensure you have reviewed your answers before submission.</p>
      )}
    </>
  );
}