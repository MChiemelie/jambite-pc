import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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

/**
 * Mobile's separate forgot-password OTP screen. Sign-in/sign-up OTP stays
 * inline on the auth screen, so this route is the reset-code check only.
 */
export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email = params.get("email") ?? "";
  const isResetFlow = params.get("returnTo") === "reset-password";

  const otpChallenge = useAuthStore((s) => s.otpChallenge);
  const verifyOTP = useAuthStore((s) => s.verifyOTP);
  const verifyPasswordResetOtp = useAuthStore((s) => s.verifyPasswordResetOtp);

  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const targetEmail = email || otpChallenge?.email || "";

  const handleVerify = async () => {
    if (!otp.trim()) {
      setError("Enter the code.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      if (isResetFlow) {
        await verifyPasswordResetOtp(targetEmail, otp.trim());
        navigate(
          `/reset-password?email=${encodeURIComponent(targetEmail)}&otp=${encodeURIComponent(otp.trim())}`,
        );
      } else {
        await verifyOTP(otp.trim(), targetEmail);
        navigate("/", { replace: true });
      }
    } catch (err) {
      setError(
        formatAuthErrorMessage(err, "That code is wrong or has expired."),
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthShell image="mail">
      <div className="auth-card">
        <form
          noValidate
          onSubmit={(event) => {
            event.preventDefault();
            if (!loading) void handleVerify();
          }}
        >
          <div className="auth-stack">
            <AuthHeading
              title="Verify Email"
              subtitle={`We sent a code to ${targetEmail}.`}
              image="mail"
            />

            <AuthField
              id="otp"
              label="Verification Code"
              value={otp}
              onChange={(event) => setOtp(event.target.value)}
              placeholder="Enter the code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              disabled={loading}
            />

            <AuthError message={error} />

            <AuthButton
              label={loading ? "Checking..." : "Verify"}
              type="submit"
              busy={loading}
              disabled={!otp.trim() || loading}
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
