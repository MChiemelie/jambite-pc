import { useState } from "react";
import { useNavigate } from "react-router-dom";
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

export default function ForgotPasswordPage() {
  const navigate = useNavigate();
  const requestPasswordReset = useAuthStore((s) => s.requestPasswordReset);
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSend = async () => {
    if (!email.trim()) {
      setError("Enter your email address.");
      return;
    }
    setLoading(true);
    setError(null);
    try {
      await requestPasswordReset(email);
      navigate(
        `/verify-email?email=${encodeURIComponent(email.trim().toLowerCase())}&returnTo=reset-password`,
      );
    } catch (err: any) {
      setError(formatAuthErrorMessage(err, "Failed to send the code."));
    } finally {
      setLoading(false);
    }
  };

  return (
    <AuthLayout>
      <AuthBrand />

      <SurfaceCard>
        <div className="flex flex-col gap-4">
          <AuthHeading
            title="Forgot your password?"
            subtitle="Enter your email and we will send you a code."
          />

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

          <AuthError message={error} />

          <AppButton
            label={loading ? "Sending..." : "Send code"}
            loading={loading}
            disabled={loading}
            onPress={handleSend}
          />

          <button
            type="button"
            onClick={() => navigate("/auth")}
            className="text-center text-sm font-semibold text-tint hover:underline"
          >
            Back to sign in
          </button>
        </div>
      </SurfaceCard>
    </AuthLayout>
  );
}
