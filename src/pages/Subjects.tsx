import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AppButton, Pill, SectionHeading, SubjectCheckbox, SurfaceCard } from '@/components/jambite/ui';
import { DURATIONS, ENGLISH, subjectMap, subjects } from '@/data/subjects';
import { getSupportedPracticeYears, warmQuestionBank } from '@/services/questions';
import { useHasUnfinishedSession, usePracticeActions, usePracticeStore, useSelectedDuration as useStoredDuration, useSelectedSubjects as useStoredSubjects, useSelectedYear as useStoredYear } from '@/stores/practice';
export default function SubjectsPage() {
  const navigate = useNavigate();
  const storedSubjects = useStoredSubjects();
  const storedDuration = useStoredDuration();
  const storedYear = useStoredYear();
  const hasUnfinishedSession = useHasUnfinishedSession();
  const { setSelection, discardSavedSession } = usePracticeActions();
  const supportedYears = useMemo(() => getSupportedPracticeYears(), []);
  const initialSelection = useMemo(() => {
    if (storedSubjects.length > 0) {
      return storedSubjects.filter((s) => s !== ENGLISH).slice(0, 3);
    }
    return [];
  }, [storedSubjects]);
  const [selected, setSelected] = useState<string[]>(initialSelection);
  const [selectedDuration, setSelectedDuration] = useState<number>(storedDuration || 120);
  const [selectedYear, setSelectedYear] = useState<string>(storedYear || 'random');
  const [error, setError] = useState<string | null>(null);
  const [confirmUnfinished, setConfirmUnfinished] = useState(false);
  useEffect(() => {
    setSelected(initialSelection);
  }, [initialSelection]);
  useEffect(() => {
    void warmQuestionBank().catch((cause) => {
      console.error('Failed to warm question bank:', cause);
    });
    void Promise.resolve(usePracticeStore.persist.rehydrate());
  }, []);
  function toggleSubject(subject: string) {
    if (subject === ENGLISH) return;
    if (selected.includes(subject)) {
      setSelected((c) => c.filter((s) => s !== subject));
      setError(null);
      return;
    }
    if (selected.length >= 3) {
      setError('Choose exactly 3 extra subjects in addition to Use of English.');
      return;
    }
    setSelected((c) => [...c, subject]);
    setError(null);
  }
  function applySelectionAndNavigate() {
    const selectedSubjectSlugs = [ENGLISH, ...selected].map((s) => subjectMap[s] ?? s);
    setSelection({ selectedSubjects: [ENGLISH, ...selected], selectedSubjectSlugs, selectedYear: selectedYear === 'random' ? undefined : selectedYear, selectedDuration });
    navigate('/practice');
  }
  function handleStartPractice() {
    if (selected.length !== 3) {
      setError(`Choose exactly 3 extra subjects before you continue.`);
      return;
    }
    if (hasUnfinishedSession) {
      setConfirmUnfinished(true);
      return;
    }
    applySelectionAndNavigate();
  }
  function handleResumeUnfinished() {
    setConfirmUnfinished(false);
    navigate('/practice');
  }
  function handleDiscardUnfinished() {
    discardSavedSession();
    setConfirmUnfinished(false);
    applySelectionAndNavigate();
  }
  return (
    <div className='flex flex-1' style={{ overflow: 'auto' }}>
      <div className='flex flex-col gap-4 p-6 pt-8 pb-12' style={{ maxWidth: 640, width: '100%', margin: '0 auto' }}>
        <SurfaceCard>
          <div className='flex flex-col gap-5'>
            <SectionHeading title='Choose your subjects' subtitle='Use of English is already included. Pick exactly three more subjects to start Practice.' />

            <div className='rounded-2xl bg-muted px-4 py-3'>
              <p className='text-sm leading-6 text-muted-foreground'>English stays locked in for every practice session.</p>
            </div>

            <div className='flex flex-row flex-wrap gap-3'>
              {subjects.map((subject) => {
                const isSelected = subject === ENGLISH || selected.includes(subject);
                return (
                  <div key={subject} style={{ width: '48%' }}>
                    <SubjectCheckbox label={subject} selected={isSelected} locked={subject === ENGLISH} onPress={() => toggleSubject(subject)} />
                  </div>
                );
              })}
            </div>

            <div className='rounded-2xl px-4 py-3' style={{ backgroundColor: 'var(--color-warn-bg)' }}>
              <p className='text-sm font-medium' style={{ color: 'var(--color-warn-text)' }}>
                {selected.length}/3 extra subjects selected
              </p>
            </div>

            <div className='flex flex-col gap-3 border-t border-border pt-4'>
              <p className='text-sm font-semibold'>Choose your practice duration</p>
              <div className='flex flex-row flex-wrap gap-2'>
                {DURATIONS.map((mins) => (
                  <Pill key={mins} label={`${mins} mins`} selected={selectedDuration === mins} onPress={() => setSelectedDuration(mins)} />
                ))}
              </div>
            </div>

            <div className='flex flex-col gap-3 border-t border-border pt-4'>
              <div className='flex items-center justify-between'>
                <p className='text-sm font-semibold'>Exam Year</p>
                <span className='text-xs text-muted-foreground'>Adaptive: auto-falls back if questions are unavailable</span>
              </div>
              <div className='flex flex-row items-center gap-3'>
                <select value={selectedYear} onChange={(e) => setSelectedYear(e.target.value)} className='w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground transition outline-none focus:ring-1 focus:ring-ring'>
                  <option value='random'>Random Year (Recommended)</option>
                  {supportedYears
                    .slice()
                    .reverse()
                    .map((year) => (
                      <option key={year} value={year}>
                        {year} UTME Past Questions
                      </option>
                    ))}
                </select>
              </div>
            </div>

            {error ? (
              <div className='rounded-2xl bg-destructive/10 px-4 py-3'>
                <p className='text-sm text-destructive'>{error}</p>
              </div>
            ) : null}

            {confirmUnfinished ? (
              <div className='rounded-2xl border border-border bg-muted px-4 py-3'>
                <p className='text-sm font-medium'>You have an unfinished practice.</p>
                <div className='mt-3 flex flex-row gap-2'>
                  <AppButton label='Resume' size='short' onPress={handleResumeUnfinished} />
                  <AppButton label='Discard' tone='ghost' size='short' onPress={handleDiscardUnfinished} />
                </div>
              </div>
            ) : null}

            <AppButton label='Start practice' disabled={selected.length !== 3} onPress={handleStartPractice} />
          </div>
        </SurfaceCard>
      </div>
    </div>
  );
}