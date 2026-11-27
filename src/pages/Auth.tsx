import { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AuthBrand,
  AuthError,
  AuthField,
  AuthHeading,
  AuthLayout,
  AuthQuestion,
  GoogleButton,
} from "@/components/jambite/auth";
import { AppButton, SurfaceCard } from "@/components/jambite/ui";
import { formatAuthErrorMessage } from "@/helpers/auth-error";
import { useAuthStore } from "@/stores/auth";

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim());
}

/**
 * Email/password auth. Sign-in and sign-up are separate routes (`/auth` and
 * `/auth/sign-up`) joined by the "Don't have an account?" question link, the
 * same way the web and mobile apps do it.
 */
export default function AuthPage({ mode }: { mode: "sign-in" | "sign-up" }) {
  const isSignUp = mode === "sign-up";
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const sendOTP = useAuthStore((s) => s.sendOTP);
  const refreshUser = useAuthStore((s) => s.refreshUser);
  const loginWithGoogle = useAuthStore((s) => s.loginWithGoogle);

  const [fullname, setFullname] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleSubmit = async () => {
    const normalizedEmail = email.trim().toLowerCase();
    if (!isValidEmail(normalizedEmail)) {
      setError("Enter a valid email address before continuing.");
      return;
    }
    if (isSignUp && fullname.trim().length < 2) {
      setError("Enter your full name to create your account.");
      return;
    }
    if (!password.trim()) {
      setError("Enter a password to continue.");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const challenge = await sendOTP(
        normalizedEmail,
        isSignUp ? fullname.trim() : undefined,
        password,
        isSignUp,
      );
      if (challenge.emailVerified) {
        await refreshUser();
        return;
      }
      navigate(`/verify-email?email=${encodeURIComponent(challenge.email)}`);
    } catch (err: any) {
      setError(
        formatAuthErrorMessage(err, "We could not send the code right now."),
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogle = async () => {
    if (googleLoading) return;
    setGoogleLoading(true);
    setError(null);
    try {
      await loginWithGoogle();
    } catch (err: any) {
      setError(
        formatAuthErrorMessage(err, "Google sign-in could not be started."),
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  if (user) {
    return null;
  }

  return (
    <AuthLayout>
      <AuthBrand />

      <SurfaceCard>
        <div className="flex flex-col gap-4">
          <AuthHeading
            title={isSignUp ? "Join the League" : "Welcome back"}
            subtitle={
              isSignUp
                ? "Enter your name, email and password to create your account."
                : "Enter your email and password to sign in."
            }
          />

          {isSignUp && (
            <AuthField
              id="fullname"
              label="Full name"
              value={fullname}
              onChange={(e) => setFullname(e.target.value)}
              placeholder="John Doe"
              autoCapitalize="words"
              autoComplete="name"
            />
          )}

          <AuthField
            id="email"
            label="Email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="johndoe@email.com"
            autoCapitalize="none"
            autoComplete="email"
            inputMode="email"
          />

          <div className="flex flex-col gap-1.5">
            <AuthField
              id="password"
              label="Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
              autoComplete={isSignUp ? "new-password" : "current-password"}
            />
            {isSignUp && (
              <p className="text-xs text-muted-foreground">
                Must be at least 8 characters.
              </p>
            )}
          </div>

          {!isSignUp && (
            <button
              type="button"
              onClick={() => navigate("/forgot-password")}
              className="self-end text-sm font-semibold text-tint hover:underline"
            >
              Forgot password?
            </button>
          )}

          <AuthError message={error} />

          <AppButton
            label={
              loading
                ? "Sending code..."
                : isSignUp
                  ? "Create account"
                  : "Sign in"
            }
            loading={loading}
            disabled={loading}
            onPress={handleSubmit}
          />

          <div className="relative my-1">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t border-border" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">Or</span>
            </div>
          </div>

          <GoogleButton
            loading={googleLoading}
            disabled={loading}
            onPress={handleGoogle}
          />
        </div>
      </SurfaceCard>

      <AuthQuestion
        prompt={
          isSignUp ? "Already have an account?" : "Don't have an account?"
        }
        actionLabel={isSignUp ? "Sign in" : "Sign up"}
        onAction={() => navigate(isSignUp ? "/auth" : "/auth/sign-up")}
      />
    </AuthLayout>
  );
}
