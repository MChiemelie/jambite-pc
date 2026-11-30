import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  AuthButton,
  AuthError,
  AuthField,
  AuthHeading,
  AuthTextButton,
} from "@/components/auth/AuthPrimitives";
import { AuthShell } from "@/components/auth/AuthShell";
import { formatAuthErrorMessage } from "@/helpers/auth-error";
import { useAuthStore } from "@/stores/auth";

/** Mobile's forgot-password email screen (its code check is a separate screen). */
export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const requestPasswordReset = useAuthStore((s) => s.requestPasswordReset);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  // Mobile names this route "Forgot Password" in its stack header.
  useEffect(() => {
    document.title = "Forgot Password";
    return () => {
      document.title = "Jambite — Ace JAMB with AI CBT Practice";
    };
  }, []);

  const handleSend = async () => {
    if (!email.trim()) {
      setError("Enter your email.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await requestPasswordReset(email);
      navigate(
        `/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}&returnTo=reset-password`,
      );
    } catch (err) {
      setError(formatAuthErrorMessage(err, "Could not send the code."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell image="hash">
      <div className="auth-card">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!loading) void handleSend();
          }}
        >
          <div className="auth-stack">
            <h2 className="auth-sr-only">Forgot Password</h2>
            <AuthHeading
              title="Forgot your password?"
              subtitle="Enter your email and we will send you a code."
              image="hash"
            />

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
              disabled={loading}
            />

            <AuthError message={error} />

            <AuthButton
              label={loading ? "Sending..." : "Send code"}
              type="submit"
              busy={loading}
            />

            <AuthTextButton
              label="Back"
              onPress={() => navigate(-1)}
              disabled={loading}
            />
          </div>
        </form>
      </div>
    </AuthShell>
  );
}
