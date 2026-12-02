import { useState } from 'react';
import { MetricTile, SurfaceCard } from '@/components/jambite/ui';
import { formatDateTime, formatDuration, formatSpeed, getDisplaySubject } from '@/helpers/format';

import type { Performance, Practice } from '@/types';

const sessionImage = '/images/icons/computer.png';
const subjectImage = '/images/icons/book.png';
const answeredImage = '/images/icons/pencil.png';
const durationImage = '/images/icons/clock.png';
const speedImage = '/images/icons/flash.png';
const accuracyImage = '/images/icons/target.png';
const completedImage = '/images/icons/tick.png';
const savedImage = '/images/icons/flag.png';
const strongestImage = '/images/icons/crown.png';

function scoreColor(percent: number) {
  if (percent >= 70) return '#18A77A';
  if (percent >= 45) return '#C67A16';
  return '#F16B62';
}

function HistoryMiniAccuracyRing({ correct, total, size = 68 }: { correct: number; total: number; size?: number }) {
  const strokeWidth = 6;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const hasAttempts = total > 0;
  const accuracy = hasAttempts ? Math.min(Math.round((correct / total) * 100), 100) : 0;
  const incorrectPortion = hasAttempts ? Math.min(Math.max(total - correct, 0) / total, 1) : 0;
  const correctPortion = hasAttempts ? Math.min(Math.max(correct, 0) / total, 1) : 0;

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} role='img' aria-label={`${hasAttempts ? `${accuracy}%` : 'No'} accuracy`}>
      <circle cx={size / 2} cy={size / 2} r={radius} fill='none' stroke='var(--color-track)' strokeWidth={strokeWidth} />
      {incorrectPortion > 0 ? <circle cx={size / 2} cy={size / 2} r={radius} fill='none' stroke='#F16B62' strokeWidth={strokeWidth} strokeDasharray={`${incorrectPortion * circumference} ${circumference}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} /> : null}
      {correctPortion > 0 ? <circle cx={size / 2} cy={size / 2} r={radius} fill='none' stroke='#18A77A' strokeWidth={strokeWidth} strokeDasharray={`${correctPortion * circumference} ${circumference}`} strokeDashoffset={-incorrectPortion * circumference} transform={`rotate(-90 ${size / 2} ${size / 2})`} /> : null}
      <text x='50%' y='52%' textAnchor='middle' dominantBaseline='middle' fontSize={size > 60 ? 14 : 12} fontWeight='bold' fill='var(--color-foreground)'>
        {hasAttempts ? `${accuracy}%` : '—'}
      </text>
    </svg>
  );
}

type SubjectRow = { key: string; name: string; correct: number; total: number; percent: number };

export function PracticeHistoryItem({ practice, performances = [] }: { practice: Practice; performances?: Performance[] }) {
  const [expanded, setExpanded] = useState(false);
  const isCompleted = Boolean(practice.completed);
  const statusColor = isCompleted ? '#18A77A' : '#C67A16';
  const totalAttempts = Math.max(practice.totalAttempts || 0, 0);
  const totalCorrect = Math.max(practice.totalCorrect || 0, 0);
  const totalQuestions = Math.max(practice.totalQuestions || 0, 0);
  const accuracy = totalAttempts > 0 ? Math.min(Math.round((totalCorrect / totalAttempts) * 100), 100) : 0;

  const subjectRows: SubjectRow[] = performances.map((performance, index) => {
    const total = Math.max(performance.totalQuestions || 0, 0);
    const correct = Math.max(performance.correct || 0, 0);
    return { key: `${performance.subject}-${index}`, name: getDisplaySubject(performance.subject), correct, total, percent: total > 0 ? Math.min(Math.round((correct / total) * 100), 100) : 0 };
  });
  const strongest = subjectRows.length ? subjectRows.reduce((best, row) => (row.percent > best.percent ? row : best)) : null;

  return (
    <SurfaceCard>
      <div className='flex flex-col gap-4'>
        <div className='flex items-center justify-between gap-3'>
          <div className='flex min-w-0 flex-1 items-center gap-3'>
            <img src={sessionImage} alt='' aria-hidden='true' className='size-6 object-contain' />
            <div className='min-w-0 flex-1'>
              <p className='text-[10px] font-medium tracking-[1.6px] uppercase' style={{ color: 'var(--color-muted-foreground)' }}>
                Practice session
              </p>
              <p className='truncate text-xs' style={{ color: 'var(--color-foreground)' }}>
                {formatDateTime(practice.createdAt || practice.timestamp)}
              </p>
            </div>
          </div>
          <div className='flex items-center gap-2 rounded-full px-3 py-2' style={{ backgroundColor: `${statusColor}18` }}>
            <img src={isCompleted ? completedImage : savedImage} alt='' aria-hidden='true' className='size-2.5 object-contain' />
            <span className='text-[10px] font-bold tracking-wider uppercase' style={{ color: statusColor }}>
              {isCompleted ? 'Completed' : 'Saved'}
            </span>
          </div>
        </div>

        <div className='flex items-center justify-between gap-4 rounded-2xl px-4 py-4' style={{ backgroundColor: 'var(--color-surface-alt)' }}>
          <div>
            <p className='text-[10px] font-medium tracking-wider uppercase' style={{ color: 'var(--color-muted-foreground)' }}>
              Score
            </p>
            <div className='flex items-baseline gap-2'>
              <span className='text-3xl font-bold tabular-nums' style={{ color: 'var(--color-foreground)' }}>
                {practice.totalScore}
              </span>
              <span className='text-xs' style={{ color: 'var(--color-muted-foreground)' }}>
                points
              </span>
            </div>
          </div>
          <HistoryMiniAccuracyRing correct={totalCorrect} total={totalAttempts} />
        </div>

        {subjectRows.length > 0 ? (
          <div className='flex flex-col gap-2'>
            <div className='flex items-center gap-2'>
              <img src={subjectImage} alt='' aria-hidden='true' className='size-4 object-contain' />
              <span className='text-[10px] font-medium tracking-wider uppercase' style={{ color: 'var(--color-muted-foreground)' }}>
                Subjects
              </span>
            </div>
            <div className='flex flex-col gap-3 rounded-2xl border px-3 py-2' style={{ borderColor: 'var(--color-border)' }}>
              {subjectRows.map((row) => (
                <div key={row.key} className='flex flex-col gap-1'>
                  <div className='flex items-center justify-between gap-3'>
                    <span className='truncate text-xs' style={{ color: 'var(--color-foreground)' }}>
                      {row.name}
                    </span>
                    <span className='text-[11px] tabular-nums' style={{ color: 'var(--color-muted-foreground)' }}>
                      {row.correct}/{row.total} · {row.percent}%
                    </span>
                  </div>
                  <div className='h-1.5 overflow-hidden rounded-full' style={{ backgroundColor: 'var(--color-track)' }}>
                    <div className='h-full rounded-full' style={{ width: `${row.percent}%`, backgroundColor: scoreColor(row.percent) }} />
                  </div>
                </div>
              ))}
            </div>
            {strongest ? (
              <div className='flex items-center gap-2'>
                <img src={strongestImage} alt='' aria-hidden='true' className='size-4 object-contain' />
                <span className='text-[11px]' style={{ color: 'var(--color-muted-foreground)' }}>
                  Strongest:{' '}
                  <strong style={{ color: 'var(--color-foreground)' }}>
                    {strongest.name} ({strongest.percent}%)
                  </strong>
                </span>
              </div>
            ) : null}
          </div>
        ) : null}

        <div className='grid grid-cols-2 gap-2 xl:grid-cols-4'>
          <MetricTile label='Answered' value={`${totalAttempts}/${totalQuestions}`} subtitle='questions' image={answeredImage} />
          <MetricTile label='Duration' value={formatDuration(practice.duration)} subtitle='total time' image={durationImage} />
          <MetricTile label='Speed' value={formatSpeed(totalAttempts, practice.duration)} subtitle='attempts per second' image={speedImage} />
          <MetricTile label='Accuracy' value={`${accuracy}%`} subtitle='correct rate' image={accuracyImage} />
        </div>

        {practice.feedback ? (
          <div className='flex flex-col gap-2'>
            <button type='button' aria-label={`${expanded ? 'Hide' : 'Show'} performance review`} aria-expanded={expanded} onClick={() => setExpanded((current) => !current)} className='flex items-center justify-between gap-3 rounded-2xl border border-border px-4 py-3'>
              <span className='flex flex-col gap-1 text-left'>
                <span className='text-[10px] font-medium tracking-wider uppercase' style={{ color: 'var(--color-tint-text)' }}>
                  Coach notes
                </span>
                <span className='text-xs font-semibold' style={{ color: 'var(--color-foreground)' }}>
                  Your review
                </span>
              </span>
              <span className='text-xs font-bold' style={{ color: 'var(--color-tint-text)' }}>
                {expanded ? 'Hide' : 'Read'}
              </span>
            </button>
            {expanded ? (
              <div className='rounded-2xl border px-4 py-3 text-xs leading-5' style={{ color: 'var(--color-warn-text)' }}>
                {practice.feedback}
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </SurfaceCard>
  );
}