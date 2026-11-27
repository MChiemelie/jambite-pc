import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  AuthBrand,
  AuthError,
  AuthField,
  AuthHeading,
  AuthLayout,
} from "@/components/jambite/auth";
import { AppButton, SurfaceCard } from "@/components/jambite/ui";
import { formatAuthErrorMessage } from "@/helpers/auth-error";
import { useAuthStore } from "@/stores/auth";

/**
 * One screen for both code checks: verifying an email after sign-in/up, and
 * verifying a password-reset code (`returnTo=reset-password`).
 */
export default function VerifyEmailPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const email = params.get("email") ?? "";
  const returnTo = params.get("returnTo") ?? "signin";
  const isResetFlow = returnTo === "reset-password";

  const otpChallenge = useAuthStore((s) => s.otpChallenge);
  const verifyOTP = useAuthStore((s) => s.verifyOTP);
  const verifyPasswordResetOtp = useAuthStore((s) => s.verifyPasswordResetOtp);
  const clearOTPChallenge = useAuthStore((s) => s.clearOTPChallenge);
  const requestPasswordReset = useAuthStore((s) => s.requestPasswordReset);
  const resendVerificationOtp = useAuthStore((s) => s.resendVerificationOtp);

  const [otp, setOtp] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);

  const targetEmail = email || otpChallenge?.email || "";

  const handleVerify = async () => {
    if (!otp.trim()) {
      setError("Enter the verification code.");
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
        navigate("/");
      }
    } catch (err: any) {
      setError(formatAuthErrorMessage(err, "That code could not be verified."));
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (!targetEmail) return;
    setResending(true);
    setError(null);
    try {
      if (isResetFlow) {
        await requestPasswordReset(targetEmail);
      } else {
        await resendVerificationOtp(targetEmail);
      }
    } catch (err: any) {
      setError(formatAuthErrorMessage(err, "Could not resend the code."));
    } finally {
      setResending(false);
    }
  };

  return (
    <AuthLayout>
      <AuthBrand />

      <SurfaceCard>
        <div className="flex flex-col gap-4">
          <AuthHeading
            title={isResetFlow ? "Check your email" : "Verify your email"}
            subtitle={`We sent a code to ${targetEmail || "your email"}.`}
          />

          <AuthField
            id="otp"
            label="Verification code"
            value={otp}
            onChange={(e) => setOtp(e.target.value)}
            placeholder="Enter the code"
            inputMode="numeric"
            maxLength={6}
            autoComplete="one-time-code"
            autoFocus
            inputClassName="text-center font-mono text-lg tracking-widest"
          />

          <AuthError message={error} />

          <AppButton
            label={loading ? "Verifying..." : "Verify code"}
            loading={loading}
            disabled={loading || !otp.trim()}
            onPress={handleVerify}
          />

          <AppButton
            label={resending ? "Resending..." : "Resend code"}
            tone="ghost"
            disabled={resending || loading}
            onPress={handleResend}
          />

          <button
            type="button"
            onClick={() => {
              clearOTPChallenge();
              navigate("/auth");
            }}
            className="text-center text-sm font-semibold text-tint hover:underline"
          >
            Use another email
          </button>
        </div>
      </SurfaceCard>
    </AuthLayout>
  );
}
