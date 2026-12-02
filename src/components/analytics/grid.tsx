import AccuracyCard from './accuracy';
import AttemptsCard from './attempts';
import DurationCard from './duration';
import { PracticePreviewCard } from './practice-preview-card';
import PrecisionCard from './precision';
import ScoresCard from './scores';
import SubjectsCard from './subjects';

import type { AnalyticsResult } from '@/types';

export default function AnalyticsGrid({ analytics }: { analytics: AnalyticsResult }) {
  const pa = analytics.practiceAnalytics;

  return (
    <div className='grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3'>
      <AccuracyCard totalCorrect={pa.totalCorrect} totalAttempts={pa.totalAttempts} totalIncorrect={pa.totalIncorrect} />
      <AttemptsCard totalAttempts={pa.totalAttempts} totalQuestions={pa.totalQuestions} />
      <DurationCard data={analytics.durationData} highestScore={analytics.highestScore} />
      <ScoresCard data={analytics.subjectsScoreData} />
      <SubjectsCard data={analytics.subjectsAttemptsData} />

      <PrecisionCard data={analytics.acumenData} />
      <div className='md:col-span-2 lg:col-span-3'>
        <PracticePreviewCard practices={analytics.practices} />
      </div>
    </div>
  );
}