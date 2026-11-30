import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AuthButton,
  AuthError,
  AuthHeading,
  AuthPasswordField,
} from "@/components/auth/AuthPrimitives";
import { AuthShell } from "@/components/auth/AuthShell";
import { formatAuthErrorMessage } from "@/helpers/auth-error";
import { useAuthStore } from "@/stores/auth";

/** Mobile's reset screen — no separate set-password screen exists. */
export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email = params.get("email") ?? "";
  const otp = params.get("otp") ?? "";
  const resetPassword = useAuthStore((s) => s.resetPassword);

  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleReset = async () => {
    if (password.length < 8) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await resetPassword(email, otp, password);
      navigate("/auth", { replace: true });
    } catch (err) {
      setError(
        formatAuthErrorMessage(
          err,
          "Could not reset your password. Try again.",
        ),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell image="setting">
      <div className="auth-card">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!loading) void handleReset();
          }}
        >
          <div className="auth-stack">
            <AuthHeading
              title="Reset your password"
              subtitle={`Create a new password for ${email}.`}
              image="setting"
            />

            <AuthPasswordField
              id="password"
              label="Password"
              value={password}
              onChange={setPassword}
              placeholder="••••••••"
              autoComplete="new-password"
              disabled={loading}
            />

            <AuthPasswordField
              id="confirm"
              label="Confirm password"
              value={confirm}
              onChange={setConfirm}
              placeholder="••••••••"
              autoComplete="new-password"
              disabled={loading}
            />

            <AuthError message={error} />

            <AuthButton
              label={loading ? "Resetting..." : "Reset password"}
              type="submit"
              busy={loading}
            />
          </div>
        </form>
      </div>
    </AuthShell>
  );
}
