import type { Practice } from "./practice";

export type AnalyticsResult = {
  practices: Practice[];
  practiceAnalytics: PracticeAnalytics;
  performanceAnalytics: PerformanceAnalytics;
  accuracyData: AccuracyProps["data"];
  subjectsScoreData: ScoresProps["data"];
  subjectsAttemptsData: SubjectsProps["data"];
  acumenData: AcumenProps["data"];
  durationData: DurationProps;
  mostPracticed: MostPracticedSubjectResult;
  bestPractice: Practice;
  highestScore: Practice;
};

export type PerformanceAnalytics = {
  totalCorrect: number;
  totalAttempts: number;
  subjects: {
    subject: string;
    totalQuestions: number;
    totalAttempts: number;
    totalCorrect: number;
    score: number;
    sessions: number;
  }[];
};

export type PracticeAnalytics = {
  totalPractices: number;
  totalDuration: number;
  totalQuestions: number;
  totalCorrect: number;
  totalScore: number;
  totalIncorrect: number;
  totalAttempts: number;
};

export type AccuracyProps = {
  data: Array<{
    correct: number;
    incorrect: number;
  }>;
};

export type SubjectsProps = {
  data: Array<{
    subject: string;
    attempts: number;
    sessions: number;
  }>;
};

export type ScoresProps = {
  data: Array<{
    subject: string;
    score: number;
  }>;
};

type DurationItem = {
  metric: string;
  score: number;
  duration: number;
};

export type DurationProps = DurationItem[];

export type AcumenProps = {
  data: Array<{
    subject: string;
    correct: number;
    incorrect: number;
  }>;
};

export type MostPracticedSubjectResult = {
  mostPracticedSubject: string;
  mostPracticedCount: number;
};
