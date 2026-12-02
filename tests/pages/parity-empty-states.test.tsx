import { act, cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactElement } from 'react';

const svc = vi.hoisted(() => ({ getUserData: vi.fn(), getWordFeed: vi.fn(), calculateAnalytics: vi.fn(), calculateStreaks: vi.fn(), getPractices: vi.fn(), getPerformances: vi.fn(), checkForAppUpdates: vi.fn() }));

vi.mock('@/services/user', () => ({ getUserData: svc.getUserData }));
vi.mock('@/services/words', () => ({ getWordFeed: svc.getWordFeed }));
vi.mock('@/helpers/analytics', () => ({ calculateAnalytics: svc.calculateAnalytics }));
vi.mock('@/helpers/streak', () => ({ calculateStreaks: svc.calculateStreaks }));
vi.mock('@/services/analytics', () => ({ getPractices: svc.getPractices, getPerformances: svc.getPerformances }));
vi.mock('@/services/app-update', () => ({ checkForAppUpdates: svc.checkForAppUpdates }));
vi.mock('@/hooks/use-access-state', () => ({ useAccessState: () => ({ status: 'online', isOnline: true }) }));
vi.mock('@/components/custom/whatsapp-float', () => ({ default: () => null }));
vi.mock('@/components/dashboard/select-subjects', () => ({ SelectSubjects: () => null }));
vi.mock('@/components/jambite', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, AnnualEditionUpdateModal: () => null, UpdateAvailableModal: () => null };
});

import AnalyticsPage from '@/pages/Analytics';
import Dashboard from '@/pages/Dashboard';
import HistoryPage from '@/pages/History';

const emptyAnalytics = {
  practices: [],
  practiceAnalytics: { totalPractices: 0, totalDuration: 0, totalQuestions: 0, totalCorrect: 0, totalScore: 0, totalIncorrect: 0, totalAttempts: 0 },
  performanceAnalytics: { totalCorrect: 0, totalAttempts: 0, subjects: [] },
  accuracyData: [{ correct: 0, incorrect: 0 }],
  subjectsScoreData: [],
  subjectsAttemptsData: [],
  acumenData: [],
  durationData: [],
  mostPracticed: { mostPracticedSubject: 'None', mostPracticedCount: 0 },
  bestPractice: {},
  highestScore: {}
};
const emptyStreak = { currentStreak: 0, longestStreak: 0, practiceDates: [] };

function imageSrcs(container: HTMLElement) {
  return Array.from(container.querySelectorAll('img')).map((img) => img.getAttribute('src'));
}

async function renderPage(page: ReactElement) {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(<MemoryRouter>{page}</MemoryRouter>);
  });
  return result;
}

beforeEach(() => {
  vi.clearAllMocks();
  svc.getUserData.mockResolvedValue({ fullname: 'Test User' });
  svc.getWordFeed.mockResolvedValue([]);
  svc.calculateAnalytics.mockResolvedValue(emptyAnalytics);
  svc.calculateStreaks.mockResolvedValue(emptyStreak);
  svc.getPractices.mockResolvedValue([]);
  svc.getPerformances.mockResolvedValue([]);
  svc.checkForAppUpdates.mockResolvedValue({ status: 'none' });
});

afterEach(cleanup);

describe('Dashboard empty and error states', () => {
  it("renders mobile's no-word copy and book image", async () => {
    const { container } = await renderPage(<Dashboard />);
    expect(await screen.findByText('No word today')).toBeInTheDocument();
    expect(screen.getByText('The daily word could not load. The rest of your dashboard still works.')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/book.png');
  });

  it("renders mobile's error copy and chart image", async () => {
    svc.getUserData.mockRejectedValue(new Error('offline'));
    svc.calculateAnalytics.mockRejectedValue(new Error('offline'));
    svc.getWordFeed.mockRejectedValue(new Error('offline'));
    const { container } = await renderPage(<Dashboard />);
    expect(await screen.findByText('Dashboard unavailable')).toBeInTheDocument();
    expect(screen.getByText('Could not load your dashboard. Try again.')).toBeInTheDocument();
    expect(screen.getByText('Try again')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/chart.png');
  });
});

describe('History empty and error states', () => {
  it("renders mobile's empty copy and calendar image", async () => {
    const { container } = await renderPage(<HistoryPage />);
    expect(await screen.findByText('No practice history yet')).toBeInTheDocument();
    expect(screen.getByText('Start here')).toBeInTheDocument();
    expect(screen.getByText('Finish a practice session to see your scores, accuracy and speed here.')).toBeInTheDocument();
    expect(screen.getByText('Start Practising')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/calender.png');
  });

  it("renders mobile's error copy and computer image", async () => {
    svc.getPractices.mockRejectedValue(new Error('offline'));
    const { container } = await renderPage(<HistoryPage />);
    expect(await screen.findByText('History unavailable')).toBeInTheDocument();
    expect(screen.getByText('Could not load your history. Try again.')).toBeInTheDocument();
    expect(screen.getByText('Retry')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/computer.png');
  });
});

describe('Analytics empty and error states', () => {
  it("renders mobile's empty copy and chart image", async () => {
    const { container } = await renderPage(<AnalyticsPage />);
    expect(await screen.findByText('No stats yet')).toBeInTheDocument();
    expect(screen.getByText('Finish one practice session to see your stats, speed and subject scores.')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/chart.png');
  });

  it("renders mobile's error copy and chart image", async () => {
    svc.calculateAnalytics.mockRejectedValue(new Error('offline'));
    svc.calculateStreaks.mockRejectedValue(new Error('offline'));
    const { container } = await renderPage(<AnalyticsPage />);
    expect(await screen.findByText('Analytics unavailable')).toBeInTheDocument();
    expect(screen.getByText('Could not load your stats. Try again.')).toBeInTheDocument();
    expect(screen.getByText('Retry')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/chart.png');
  });
});