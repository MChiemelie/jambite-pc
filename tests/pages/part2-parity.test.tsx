import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactElement } from 'react';

const svc = vi.hoisted(() => ({ getUserData: vi.fn(), deleteAccount: vi.fn(), updateProfile: vi.fn(), logout: vi.fn(), getGlobalLeaderboard: vi.fn(), invalidateLeaderboardCache: vi.fn(), isOnline: true }));

vi.mock('@/services/user', () => ({ getUserData: svc.getUserData, deleteAccount: svc.deleteAccount, updateProfile: svc.updateProfile }));
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ logout: svc.logout }) }));
vi.mock('@/services/leaderboard', () => ({ getGlobalLeaderboard: svc.getGlobalLeaderboard, invalidateLeaderboardCache: svc.invalidateLeaderboardCache }));
vi.mock('@/hooks/use-access-state', () => ({ useAccessState: () => ({ status: svc.isOnline ? 'online' : 'offline', isOnline: svc.isOnline }) }));
vi.mock('@/components/custom/whatsapp-float', () => ({ default: () => null }));

import Account from '@/components/forms/account';
import LeaderboardPage from '@/pages/Leaderboard';
import ProfilePage from '@/pages/Profile';

const user = { id: 'u1', userId: 'u1', fullname: 'Jane Doe', email: 'jane@example.com', birthday: '2000-01-02', phone: '08123456789', gender: 'female', location: 'Lagos, Nigeria', subjects: ['Use of English', 'Mathematics', 'Biology', 'Physics'] };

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
  svc.isOnline = true;
  svc.getUserData.mockResolvedValue(user);
  svc.updateProfile.mockResolvedValue(user);
  svc.getGlobalLeaderboard.mockResolvedValue([]);
});

afterEach(cleanup);

describe('Account states', () => {
  it("renders mobile's not-signed-in copy and user image", async () => {
    svc.getUserData.mockResolvedValue(null);
    const { container } = await renderPage(<ProfilePage />);
    expect(await screen.findByText('Not signed in')).toBeInTheDocument();
    expect(screen.getByText('Sign in to edit your profile.')).toBeInTheDocument();
    expect(screen.getByText('Refresh')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/user.png');
  });

  it("uses mobile's account error description", async () => {
    svc.getUserData.mockRejectedValue(new Error('offline'));
    const { container } = await renderPage(<ProfilePage />);
    expect(await screen.findByText('Not signed in')).toBeInTheDocument();
    expect(screen.getByText('We could not load your account right now.')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/user.png');
  });

  it("uses mobile's section copy, images and validation messages", async () => {
    let result!: ReturnType<typeof render>;
    await act(async () => {
      result = render(<Account user={user as never} onSave={svc.updateProfile} onSignOut={svc.logout} onDeleteAccount={svc.deleteAccount} />);
    });
    expect(screen.getByText('Account Settings')).toBeInTheDocument();
    expect(screen.getByText('Keep your details up to date.')).toBeInTheDocument();
    expect(screen.getByText('4 of 4 selected. Use of English is always included.')).toBeInTheDocument();
    expect(screen.getByText('Sign out')).toBeInTheDocument();
    expect(screen.getByText('Delete account')).toBeInTheDocument();
    expect(imageSrcs(result.container)).toEqual(expect.arrayContaining(['/images/icons/user.png', '/images/icons/book.png', '/images/icons/trash.png']));

    const nameInput = screen.getByDisplayValue('Jane Doe');
    fireEvent.change(nameInput, { target: { value: '' } });
    fireEvent.click(await screen.findByText('Save changes'));
    expect(await screen.findByText('Enter your full name.')).toBeInTheDocument();
  });
});

describe('Leaderboard states', () => {
  it("renders mobile's loading copy", async () => {
    svc.getGlobalLeaderboard.mockReturnValue(new Promise(() => {}));
    await renderPage(<LeaderboardPage />);
    expect(screen.getByText('Loading the league…')).toBeInTheDocument();
  });

  it("renders mobile's offline copy and wifi image", async () => {
    svc.isOnline = false;
    const { container } = await renderPage(<LeaderboardPage />);
    expect(await screen.findByText("You're offline")).toBeInTheDocument();
    expect(screen.getByText('The leaderboard needs internet. Your history, stats and offline practice still work.')).toBeInTheDocument();
    expect(screen.getByText('Retry')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/wifi.png');
  });

  it("renders mobile's error copy and flag image", async () => {
    svc.getGlobalLeaderboard.mockRejectedValue(new Error('offline'));
    const { container } = await renderPage(<LeaderboardPage />);
    expect(await screen.findByText('Leaderboard unavailable')).toBeInTheDocument();
    expect(screen.getByText('Could not load the leaderboard. Check your connection.')).toBeInTheDocument();
    expect(screen.getByText('Try again')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/flag.png');
  });

  it("renders mobile's empty board copy and trophy image", async () => {
    const { container } = await renderPage(<LeaderboardPage />);
    expect(await screen.findByText('No scores yet. Practise to get on the board!')).toBeInTheDocument();
    expect(screen.getByText('League of Champions')).toBeInTheDocument();
    expect(screen.getByText('Top students in Jambite')).toBeInTheDocument();
    expect(imageSrcs(container)).toContain('/images/icons/trophy.png');
  });

  it("uses mobile's medals and fields without PC-only attempts", async () => {
    svc.getGlobalLeaderboard.mockResolvedValue([
      { rank: 1, userId: 'u1', fullname: 'Ada', totalScore: 90, duration: 60, totalCorrect: 9, totalAttempts: 10 },
      { rank: 2, userId: 'u2', fullname: 'Ben', totalScore: 80, duration: 70, totalCorrect: 8, totalAttempts: 10 },
      { rank: 4, userId: 'u3', fullname: 'Cid', totalScore: 70, duration: 80, totalCorrect: 7, totalAttempts: 10 }
    ]);
    const { container } = await renderPage(<LeaderboardPage />);
    expect(await screen.findByText('🥇')).toBeInTheDocument();
    expect(screen.getByText('🥈')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getAllByText('9/10 correct')).toHaveLength(1);
    expect(container.textContent).not.toContain(' attempts');
  });
});