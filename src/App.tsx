import { lazy, Suspense, useEffect, useRef, useState } from "react";
import {
  Navigate,
  Route,
  HashRouter as Router,
  Routes,
} from "react-router-dom";
import {
  AnalyticsLoading,
  Loading,
  NotFound,
  PrivacyConsent,
} from "@/components/custom";
import { AppButton, SurfaceCard } from "@/components/jambite/ui";
import Sidebar from "@/components/sidebar/sidebar";
import { useInstallAccessStateListeners } from "@/hooks/use-access-state";
import { useRealtimeSubscription } from "@/hooks/use-realtime-subscription";
import { hasGivenConsent } from "@/services/privacy-consent";
import {
  ActivationPage,
  AuthPage,
  Dashboard,
  ForgotPasswordPage,
  HistoryPage,
  LeaderboardPage,
  PracticeDetailsPage,
  ProfilePage,
  ResetPasswordPage,
  SubjectsPage,
  VerifyEmailPage,
} from "./pages";
import { useAuthStore } from "./stores/auth";
import { useUserStore } from "./stores/user";

const AnalyticsPage = lazy(() => import("./pages/Analytics"));
const PracticePage = lazy(() =>
  import("./pages/Practice").then((m) => ({ default: m.PracticePage })),
);

function SessionLostDialog({
  onContinueOffline,
}: {
  onContinueOffline: () => void;
}) {
  const logout = useAuthStore((s) => s.logout);
  const [signOutError, setSignOutError] = useState<string | null>(null);
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-6">
      <SurfaceCard className="w-full max-w-sm">
        <div className="flex flex-col gap-4">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">
              Sign In Required
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              You are back online. Sign in again to use AI.
            </p>
          </div>
          {signOutError ? (
            <p className="text-sm text-destructive">{signOutError}</p>
          ) : null}
          <AppButton label="Later" tone="ghost" onPress={onContinueOffline} />
          <AppButton
            label="Sign In"
            onPress={() => {
              onContinueOffline();
              setSignOutError(null);
              void logout().catch(() => setSignOutError("Sign-out failed"));
            }}
          />
        </div>
      </SurfaceCard>
    </div>
  );
}

function App() {
  const {
    user,
    isLoading,
    showLaunchReauthPrompt,
    dismissLaunchReauthPrompt,
    checkSession,
  } = useUserStore();
  const [consentGiven, setConsentGiven] = useState(() => hasGivenConsent());
  const booted = useRef(false);

  // One pair of connectivity listeners for the whole app.
  useInstallAccessStateListeners();

  // Boot the session once, after privacy consent. Without this the auth store
  // stays at its initial `isLoading: true` and the app never leaves <Loading />.
  useEffect(() => {
    if (!consentGiven || booted.current) return;
    booted.current = true;
    void checkSession();
  }, [consentGiven, checkSession]);

  // Sync triggers on app start, foreground, and reconnect. No polling.
  useRealtimeSubscription((user as { userId?: string } | null)?.userId);

  if (!consentGiven) {
    return <PrivacyConsent onAccept={() => setConsentGiven(true)} />;
  }

  if (isLoading) {
    return <Loading />;
  }

  return (
    <Router>
      <Routes>
        {!user ? (
          <>
            <Route path="/auth" element={<AuthPage mode="sign-in" />} />
            <Route path="/auth/sign-up" element={<AuthPage mode="sign-up" />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />
            <Route path="/verify-email" element={<VerifyEmailPage />} />
            <Route path="/reset-password" element={<ResetPasswordPage />} />
            <Route path="*" element={<Navigate to="/auth" replace />} />
          </>
        ) : (
          <>
            <Route
              path="/practice"
              element={
                <Suspense fallback={<Loading />}>
                  <PracticePage />
                </Suspense>
              }
            />
            <Route path="/activate" element={<ActivationPage />} />
            <Route path="/practice/:id" element={<PracticeDetailsPage />} />
            <Route path="/subjects" element={<SubjectsPage />} />
            <Route
              path="/*"
              element={
                <Sidebar>
                  <Suspense fallback={<Loading />}>
                    <Routes>
                      <Route path="/" element={<Dashboard />} />
                      <Route path="/dashboard" element={<Dashboard />} />
                      <Route
                        path="/analytics"
                        element={
                          <Suspense fallback={<AnalyticsLoading />}>
                            <AnalyticsPage />
                          </Suspense>
                        }
                      />
                      <Route path="/profile" element={<ProfilePage />} />
                      <Route path="/history" element={<HistoryPage />} />
                      <Route
                        path="/leaderboard"
                        element={<LeaderboardPage />}
                      />
                      <Route path="*" element={<NotFound />} />
                    </Routes>
                  </Suspense>
                </Sidebar>
              }
            />
          </>
        )}
      </Routes>

      {user && showLaunchReauthPrompt && (
        <SessionLostDialog onContinueOffline={dismissLaunchReauthPrompt} />
      )}
    </Router>
  );
}

export default App;
