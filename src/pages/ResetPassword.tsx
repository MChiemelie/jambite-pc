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
      navigate("/auth");
    } catch (err: any) {
      setError(formatAuthErrorMessage(err, "Failed to reset the password."));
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
            title="Reset your password"
            subtitle={`Create a new password for ${email}.`}
          />

          <AuthField
            id="password"
            label="New password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your new password"
            autoComplete="new-password"
          />

          <AuthField
            id="confirm"
            label="Confirm new password"
            type="password"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            placeholder="Repeat your new password"
            autoComplete="new-password"
          />

          <AuthError message={error} />

          <AppButton
            label={loading ? "Resetting..." : "Reset password"}
            loading={loading}
            disabled={loading}
            onPress={handleReset}
          />
        </div>
      </SurfaceCard>
    </AuthLayout>
  );
}
