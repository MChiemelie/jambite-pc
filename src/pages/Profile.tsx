import { RefreshCcw } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Account from '@/components/forms/account';
import { AppButton, EmptyState, LoadingBlock } from '@/components/jambite/ui';
import { deleteAccount, getUserData, updateProfile } from '@/services/user';
import { useUserStore } from '@/stores/user';

import type { User } from '@/types';

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : '';
}

export default function ProfilePage() {
  const { logout } = useUserStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<User | null>(null);
  const [saving, setSaving] = useState(false);

  const loadUser = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUser(await getUserData());
    } catch {
      setError('We could not load your account right now.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUser();
  }, [loadUser]);

  async function handleSave(updates: Record<string, unknown>) {
    try {
      setSaving(true);
      const nextUser = await updateProfile(updates);
      setUser(nextUser as User);
      window.alert('Profile updated\n\nYour details were saved.');
    } catch (saveError) {
      window.alert(`Update failed\n\n${errorMessage(saveError) || 'Try again.'}`);
    } finally {
      setSaving(false);
    }
  }

  async function handleSignOut() {
    try {
      await logout();
    } catch (signOutError) {
      window.alert(`Sign-out failed\n\n${errorMessage(signOutError) || 'Try again.'}`);
    }
  }

  async function handleDeleteAccount() {
    const confirmed = window.confirm('Delete account?\n\nThis permanently removes your account and data. This cannot be undone.');
    if (!confirmed) return;

    try {
      const success = await deleteAccount();
      if (success) {
        setUser(null);
        navigate('/auth');
      } else {
        window.alert('Error\n\nCould not delete your account. Try again.');
      }
    } catch {
      window.alert('Error\n\nCould not delete your account. Try again.');
    }
  }

  if (loading) {
    return (
      <div className='flex flex-1 justify-center px-4 py-10'>
        <LoadingBlock label='Loading your account…' />
      </div>
    );
  }

  if (!user) {
    return (
      <div className='flex flex-1 px-4 py-10'>
        <EmptyState title='Not signed in' description={error || 'Sign in to edit your profile.'} image='/images/icons/user.png' action={<AppButton label='Refresh' icon={RefreshCcw} onPress={() => void loadUser()} />} />
      </div>
    );
  }

  return <Account user={user} saving={saving} onSave={handleSave} onSignOut={handleSignOut} onDeleteAccount={handleDeleteAccount} />;
}