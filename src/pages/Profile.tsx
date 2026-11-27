import { useCallback, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import Account from "@/components/forms/account";
import { AppButton, EmptyState, LoadingBlock } from "@/components/jambite/ui";
import { deleteAccount, getUserData } from "@/services/user";
import { useUserStore } from "@/stores/user";

export default function ProfilePage() {
  const { logout } = useUserStore();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [user, setUser] = useState<any>(null);

  const loadUser = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setUser(await getUserData());
    } catch {
      setError("We could not load your account right now.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadUser();
  }, [loadUser]);

  async function handleSignOut() {
    try {
      await logout();
    } catch {}
  }

  async function handleDeleteAccount() {
    const confirmed = window.confirm(
      "Delete Account — This will permanently delete your account and all your data including practice history, performance records, payment information, and activations. This action cannot be undone.\n\nPress OK to permanently delete.",
    );
    if (!confirmed) return;

    try {
      const success = await deleteAccount();
      if (success) {
        setUser(null);
        navigate("/auth");
      } else {
        window.alert("Failed to delete account. Please try again.");
      }
    } catch {
      window.alert("Failed to delete account. Please try again.");
    }
  }

  if (loading) {
    return (
      <div className="flex flex-1 justify-center px-4">
        <LoadingBlock label="Loading account..." />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="flex flex-1 px-4">
        <EmptyState
          title="No active account session"
          description={error || "Sign in to access your account settings."}
          action={<AppButton label="Refresh" onPress={() => loadUser()} />}
        />
      </div>
    );
  }

  return (
    <Account
      user={user}
      onSignOut={handleSignOut}
      onDeleteAccount={handleDeleteAccount}
    />
  );
}
