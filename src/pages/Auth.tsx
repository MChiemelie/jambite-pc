import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AuthButton,
  AuthError,
  AuthField,
  AuthFooter,
  AuthForgotLink,
  AuthGoogleButton,
  AuthHeading,
  AuthPasswordField,
} from "@/components/auth/AuthPrimitives";
import { AuthShell } from "@/components/auth/AuthShell";
import { cancelGoogleSignIn } from "@/components/auth/google-cancel";
import { formatAuthErrorMessage } from "@/helpers/auth-error";

// Read-only usage: the store/service owns all auth logic.
import { readAuthMeta } from "@/libraries/auth-meta";
import { useAuthStore } from "@/stores/auth";

type Mode = "sign-in" | "sign-up";
type Challenge = {
  email: string;
  needsVerification?: boolean;
  emailVerified?: boolean;
};

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

function needsVerification(challenge: Challenge | null) {
  if (!challenge) return false;
  return (
    challenge.needsVerification === true || challenge.emailVerified === false
  );
}

/**
 * Mobile's single auth screen: sign-in, sign-up and (for sign-up) the inline
 * email-verification step. Desktop adaptations A1–A3 and A6–A8 apply.
 */
export default function AuthPage({ mode }: { mode: Mode }) {
  const navigate = useNavigate();
  const [view, setView] = useState<Mode>(mode);

  const [fullname, setFullname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const googleCancelled = useRef(false);
  const restoredMode = useRef(false);

  const user = useAuthStore((s) => s.user);
  const sessionLost = useAuthStore((s) => s.sessionLost);
  const challenge = useAuthStore(
    (s) => s.otpChallenge,
  ) as unknown as Challenge | null;
  const sendOTP = useAuthStore((s) => s.sendOTP);
  const refreshUser = useAuthStore((s) => s.refreshUser);
  const verifyOTP = useAuthStore((s) => s.verifyOTP);
  const clearOTPChallenge = useAuthStore((s) => s.clearOTPChallenge);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);

  const busy = loading || verifying || googleLoading;
  const inOtpStep = view === "sign-up" && needsVerification(challenge);

  // Mobile picks its initial mode from whether the device has an account.
  useEffect(() => {
    if (restoredMode.current) return;
    restoredMode.current = true;
    void readAuthMeta()
      .then((meta) =>
        setView(meta.mode === "authenticated" ? "sign-in" : "sign-up"),
      )
      .catch(() => undefined);
  }, []);

  /** A1: one submit path with mobile's validation order preserved. */
  const handleSubmit = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setError("Enter a valid email address.");
      return;
    }
    if (view === "sign-up" && fullname.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    if (!password.trim()) {
      setError("Enter your password.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const result = (await sendOTP(
        normalizedEmail,
        view === "sign-up" ? fullname.trim() : undefined,
        password.trim(),
        view === "sign-up",
      )) as unknown as Challenge;
      if (!(view === "sign-up" && needsVerification(result))) {
        clearOTPChallenge();
        await refreshUser();
      }
    } catch (err) {
      setError(
        formatAuthErrorMessage(
          err,
          view === "sign-in"
            ? "Incorrect email or password."
            : "We could not send the code. Try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!challenge) {
      setError("Start again to get a new code.");
      return;
    }
    if (!otp.trim()) {
      setError("Enter the code from your email.");
      return;
    }
    setVerifying(true);
    setError(null);
    try {
      await verifyOTP(otp.trim(), challenge.email);
      navigate("/", { replace: true });
    } catch (err) {
      setError(formatAuthErrorMessage(err, "That code could not be verified."));
    } finally {
      setVerifying(false);
    }
  };

  const handleChangeEmail = () => {
    clearOTPChallenge();
    setOtp("");
    setError(null);
  };

  const handleSwitchMode = () => {
    clearOTPChallenge();
    setOtp("");
    setError(null);
    setView((current) => (current === "sign-up" ? "sign-in" : "sign-up"));
  };

  const handleGoogle = async () => {
    if (busy) return;
    googleCancelled.current = false;
    setGoogleLoading(true);
    setError(null);
    try {
      await loginWithGoogle();
      if (googleCancelled.current) return;
      navigate("/", { replace: true });
    } catch (err) {
      if (googleCancelled.current) return;
      if (useAuthStore.getState().user) {
        navigate("/", { replace: true });
        return;
      }
      setError(
        formatAuthErrorMessage(
          err,
          "Could not start Google sign-in. Try again.",
        ),
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  // A7: a minimal Cancel affordance while the native browser flow waits.
  const handleCancelGoogle = () => {
    googleCancelled.current = true;
    setGoogleLoading(false);
    setError("Google sign-in was cancelled.");
    void cancelGoogleSignIn().catch(() => undefined);
  };

  if (user) return null;

  const emailLabel = loading
    ? view === "sign-up"
      ? "Signing up..."
      : "Signing in..."
    : view === "sign-up"
      ? "Sign up"
      : "Sign in";

  return (
    <AuthShell image={inOtpStep ? "mail" : "user"}>
      <div className="auth-card">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (busy) return;
            void (inOtpStep ? handleVerifyOtp() : handleSubmit());
          }}
        >
          <div className="auth-stack">
            <AuthHeading
              title={
                inOtpStep
                  ? "Verify Email"
                  : view === "sign-up"
                    ? "Join The League"
                    : "Welcome back"
              }
              subtitle={
                inOtpStep
                  ? `We sent a code to ${challenge?.email}.`
                  : view === "sign-up"
                    ? "Enter your name, email and password."
                    : "Enter your email and password."
              }
              image={
                inOtpStep
                  ? "mail"
                  : user && sessionLost
                    ? "heart"
                    : view === "sign-up"
                      ? "trophy"
                      : "heart"
              }
            />

            {inOtpStep ? (
              <AuthField
                id="otp"
                label="Verification Code"
                value={otp}
                onChange={(event) => setOtp(event.target.value)}
                placeholder="Enter the code"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                disabled={busy}
              />
            ) : (
              <>
                {view === "sign-up" ? (
                  <AuthField
                    id="fullname"
                    label="Full name"
                    value={fullname}
                    onChange={(event) => setFullname(event.target.value)}
                    placeholder="John Doe"
                    autoCapitalize="words"
                    autoComplete="name"
                    disabled={busy}
                  />
                ) : null}

                <AuthField
                  id="email"
                  label="Email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="johndoe@email.com"
                  autoCapitalize="none"
                  autoComplete="email"
                  inputMode="email"
                  disabled={busy}
                />

                <AuthPasswordField
                  id="password"
                  label="Password"
                  value={password}
                  onChange={setPassword}
                  placeholder="Your password"
                  autoComplete={
                    view === "sign-up" ? "new-password" : "current-password"
                  }
                  disabled={busy}
                />

                {view === "sign-in" ? (
                  <AuthForgotLink
                    onPress={() => navigate("/forgot-password")}
                    disabled={busy}
                  />
                ) : null}
              </>
            )}

            <AuthError message={error} />

            {inOtpStep ? (
              <>
                <AuthButton
                  label={verifying ? "Verifying..." : "Verify"}
                  type="submit"
                  busy={verifying}
                  disabled={busy}
                />
                <AuthButton
                  label="Change email"
                  tone="ghost"
                  onPress={handleChangeEmail}
                  disabled={busy}
                />
              </>
            ) : (
              <>
                <AuthButton
                  label={emailLabel}
                  type="submit"
                  busy={loading}
                  disabled={busy}
                />
                <AuthGoogleButton
                  busy={googleLoading}
                  disabled={busy && !googleLoading}
                  onPress={() => void handleGoogle()}
                  onCancel={handleCancelGoogle}
                />
              </>
            )}
          </div>
        </form>
      </div>

      {!inOtpStep ? (
        <AuthFooter
          prompt={
            view === "sign-up"
              ? "Already have an account?"
              : "Don't have an account?"
          }
          action={view === "sign-up" ? "Sign In" : "Sign Up"}
          onAction={handleSwitchMode}
          disabled={busy}
        />
      ) : null}
    </AuthShell>
  );
}
