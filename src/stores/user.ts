import { useCallback } from "react";
import type { User } from "@/types";
import { useActivationStore } from "./activation";
import { useAuthStore } from "./auth";

interface UserState {
  user: User | null;
  isLoading: boolean;
  isActivated: boolean;
  sessionLost: boolean;
  showLaunchReauthPrompt: boolean;
  checkSession: () => Promise<void>;
  loginWithGoogle: () => Promise<boolean>;
  logout: () => Promise<void>;
  dismissLaunchReauthPrompt: () => void;
}

export const useUserStore = (): UserState => {
  const auth = useAuthStore();
  const activation = useActivationStore();

  const checkSession = useCallback(async () => {
    await Promise.all([auth.checkSession(), activation.checkActivation()]);
  }, [auth.checkSession, activation.checkActivation]);

  const combinedIsLoading =
    auth.isLoading || (!auth.user && activation.isLoading);
  const combinedIsActivated = activation.isActivated;

  return {
    user: auth.user,
    isLoading: combinedIsLoading,
    isActivated: combinedIsActivated,
    sessionLost: auth.sessionLost,
    showLaunchReauthPrompt: auth.showLaunchReauthPrompt,
    checkSession,
    loginWithGoogle: auth.loginWithGoogle,
    logout: auth.logout,
    dismissLaunchReauthPrompt: auth.dismissLaunchReauthPrompt,
  };
};
