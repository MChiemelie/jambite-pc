import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { ReactNode } from 'react';

const m = vi.hoisted(() => ({ authMode: 'authenticated', store: null as any, sendOTP: vi.fn(), refreshUser: vi.fn(), clearOTPChallenge: vi.fn(), verifyOTP: vi.fn(), loginWithGoogle: vi.fn() }));

vi.mock('@/stores/auth', async () => {
  const { create } = await import('zustand');
  const useAuthStore = create(() => ({}) as any);
  m.store = useAuthStore;
  return { useAuthStore };
});
vi.mock('@/libraries/auth-meta', () => ({ readAuthMeta: () => Promise.resolve({ mode: m.authMode }) }));
vi.mock('@/components/custom/notice-shell', () => ({ NoticeShell: ({ children }: { children: ReactNode }) => <div>{children}</div> }));

import AuthPage from '@/pages/Auth';

function LocationProbe() {
  const location = useLocation();
  return <div data-testid='location'>{location.pathname}</div>;
}

function renderAt(path: string, mode: 'sign-in' | 'sign-up') {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthPage mode={mode} />
      <LocationProbe />
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  m.authMode = 'authenticated';
  m.sendOTP.mockImplementation(async (email: string) => {
    const challenge = { email, emailVerified: m.authMode === 'authenticated' };
    m.store.setState({ otpChallenge: challenge });
    return challenge;
  });
  m.refreshUser.mockImplementation(async () => {
    const user = { userId: 'u1' };
    m.store.setState({ user });
    return user;
  });
  m.clearOTPChallenge.mockImplementation(() => {
    m.store.setState({ otpChallenge: null });
  });
  m.store.setState({ user: null, otpChallenge: null, sessionLost: false, sendOTP: m.sendOTP, refreshUser: m.refreshUser, clearOTPChallenge: m.clearOTPChallenge, verifyOTP: m.verifyOTP, loginWithGoogle: m.loginWithGoogle });
});

afterEach(cleanup);

describe('auth success redirect', () => {
  it('leaves /auth after a successful email and password sign-in', async () => {
    renderAt('/auth', 'sign-in');

    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jane@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign in' }));

    await waitFor(() => {
      expect(screen.getByTestId('location').textContent).toBe('/');
    });
    expect(m.refreshUser).toHaveBeenCalledTimes(1);
  });

  it('stays on the OTP step when a new account needs verification', async () => {
    m.authMode = 'none';
    renderAt('/auth/sign-up', 'sign-up');

    fireEvent.change(screen.getByLabelText('Full name'), { target: { value: 'Jane Doe' } });
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'jane@example.com' } });
    fireEvent.change(screen.getByLabelText('Password'), { target: { value: 'secret123' } });
    fireEvent.click(screen.getByRole('button', { name: 'Sign up' }));

    expect(await screen.findByLabelText('Verification Code')).toBeInTheDocument();
    expect(screen.getByTestId('location').textContent).toBe('/auth/sign-up');
    expect(m.refreshUser).not.toHaveBeenCalled();
  });
});