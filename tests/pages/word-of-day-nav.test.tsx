import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const svc = vi.hoisted(() => ({ getUserData: vi.fn(), getWordFeed: vi.fn(), calculateAnalytics: vi.fn(), calculateStreaks: vi.fn(), checkForAppUpdates: vi.fn() }));

vi.mock('@/services/user', () => ({ getUserData: svc.getUserData }));
vi.mock('@/services/words', () => ({ getWordFeed: svc.getWordFeed }));
vi.mock('@/helpers/analytics', () => ({ calculateAnalytics: svc.calculateAnalytics }));
vi.mock('@/helpers/streak', () => ({ calculateStreaks: svc.calculateStreaks }));
vi.mock('@/services/app-update', () => ({ checkForAppUpdates: svc.checkForAppUpdates }));
vi.mock('@/hooks/use-access-state', () => ({ useAccessState: () => ({ status: 'online', isOnline: true }) }));
vi.mock('@/components/custom/whatsapp-float', () => ({ default: () => null }));
vi.mock('@/components/dashboard/select-subjects', () => ({ SelectSubjects: () => null }));
vi.mock('@/components/jambite', async (importOriginal) => {
  const actual = await importOriginal<Record<string, unknown>>();
  return { ...actual, AnnualEditionUpdateModal: () => null, UpdateAvailableModal: () => null };
});

import Dashboard from '@/pages/Dashboard';

const words = [
  { word: 'hodiernal', pubDate: 'Wednesday, December 2, 2026' },
  { word: 'yesterdayish', pubDate: 'Tuesday, December 1, 2026' },
  { word: 'antique', pubDate: 'Monday, November 30, 2026' }
];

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

beforeEach(() => {
  vi.clearAllMocks();
  svc.getUserData.mockResolvedValue({ fullname: 'Test User' });
  svc.getWordFeed.mockResolvedValue(words);
  svc.calculateAnalytics.mockResolvedValue(emptyAnalytics);
  svc.calculateStreaks.mockResolvedValue({ currentStreak: 0, longestStreak: 0, practiceDates: [] });
  svc.checkForAppUpdates.mockResolvedValue({ status: 'none' });
});

afterEach(cleanup);

async function renderDashboard() {
  let result!: ReturnType<typeof render>;
  await act(async () => {
    result = render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );
  });
  return result;
}

describe('Word of the Day navigation', () => {
  it('moves to the older word with Previous and back to the newer word with Next', async () => {
    await renderDashboard();

    expect(await screen.findByText('hodiernal')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous word' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Next word' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Previous word' }));
    expect(await screen.findByText('yesterdayish')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Next word' })).toBeEnabled();

    fireEvent.click(screen.getByRole('button', { name: 'Next word' }));
    expect(await screen.findByText('hodiernal')).toBeInTheDocument();
  });

  it('disables Previous at the oldest word', async () => {
    await renderDashboard();

    await screen.findByText('hodiernal');
    const previous = screen.getByRole('button', { name: 'Previous word' });
    fireEvent.click(previous);
    fireEvent.click(previous);

    expect(await screen.findByText('antique')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Previous word' })).toBeDisabled();
  });
});