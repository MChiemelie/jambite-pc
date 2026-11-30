import { ArrowLeft, Copy, HelpCircle, KeyRound } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppButton, LoadingBlock, SurfaceCard } from "@/components/custom/ui";
import WhatsAppFloat from "@/components/custom/whatsapp-float";
import { ActivationGuideModal } from "@/components/jambite/activation-guide-modal";
import { ProductIdBox } from "@/components/jambite/product-id-box";
import { gateReasonCopy } from "@/helpers/activation-copy";
import { getEditionYear, type PracticeGateReason } from "@/services/activation";
import { useActivationStore, usePracticeGate } from "@/stores/activation";
import { useAuthStore } from "@/stores/auth";

type SubmitResult = {
  success: boolean;
  errorMessage?: string;
  requiresReactivation?: boolean;
  reason?: string;
};

const CODE_PATTERN = /^[A-Z0-9]{12}$/;

/** Keep the human-friendly dashes while typing; reject everything else. */
function sanitizeCodeInput(value: string): string {
  return value.toUpperCase().replace(/[^A-Z0-9-]/g, "");
}

function failureMessage(result: SubmitResult, editionYear: number): string {
  const gateMessage = gateReasonCopy(result.reason as PracticeGateReason);
  if (gateMessage) return gateMessage;
  return (
    result.errorMessage ||
    (result.requiresReactivation
      ? `This activation code is for a different edition. Get a new ${editionYear} Edition code.`
      : "Activation failed. Please try again.")
  );
}

/**
 * Activation screen — the only activation surface in the app (mobile parity).
 * Reached from the Practice page gate; unlocks CBT practice for this device.
 */
export default function ActivationPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isEmailVerified = Boolean(user?.emailVerified);

  const gate = usePracticeGate();
  const productId = useActivationStore((s) => s.productId);
  const checkActivation = useActivationStore((s) => s.checkActivation);
  const submitCode = useActivationStore((s) => s.submitCode);

  const [viewMode, setViewMode] = useState<"intro" | "form">("intro");
  const [guideVisible, setGuideVisible] = useState(false);
  const [code, setCode] = useState("");
  const [editionYear, setEditionYear] = useState(0);
  const yearLabel = editionYear || "";
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getEditionYear()
      .then(setEditionYear)
      .catch(() => {});
    checkActivation().catch(() => {});
  }, [checkActivation]);

  // Already activated — leave the screen.
  useEffect(() => {
    if (!gate.isLoading && gate.allowed) {
      navigate("/practice", { replace: true });
    }
  }, [gate.allowed, gate.isLoading, navigate]);

  const pasteCode = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setCode(sanitizeCodeInput(text));
        setError(null);
      }
    } catch {
      setError(
        "Could not read the clipboard. Type your activation code instead.",
      );
    }
  };

  const handleCodeChange = (value: string) => {
    setCode(sanitizeCodeInput(value));
    if (error) setError(null);
  };

  const handleActivate = async () => {
    if (!isEmailVerified) {
      setError(
        "Please verify your email address before activating. Check your inbox for the verification code sent during sign-up.",
      );
      return;
    }

    const bareCode = code.replace(/-/g, "");
    if (!CODE_PATTERN.test(bareCode)) {
      setError("Enter the 12 characters from your activation code.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result: SubmitResult = await submitCode(bareCode);
      if (!result.success) {
        setError(failureMessage(result, editionYear));
        return;
      }
      navigate("/practice", { replace: true });
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Activation failed. Please try again.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (gate.isLoading) {
    return <LoadingBlock label="Checking your activation..." />;
  }

  // A gate denial also has copy when we arrive from the Practice redirect.
  const gateMessage = gateReasonCopy(gate.reason);
  const gateNotice = gateMessage ? (
    <div
      role="alert"
      className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
    >
      {gateMessage}
    </div>
  ) : null;

  // --- Intro ---
  let screen: ReactNode;
  if (viewMode === "intro") {
    screen = (
      <div className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground">
        <div className="flex flex-1 items-center justify-center">
          <div
            className="flex h-36 w-36 items-center justify-center rounded-full"
            style={{
              backgroundColor:
                "color-mix(in srgb, var(--color-tint) 12%, transparent)",
            }}
          >
            <KeyRound
              className="h-16 w-16"
              style={{ color: "var(--color-tint-text)" }}
            />
          </div>
        </div>

        <div className="flex flex-col gap-5 px-6 pb-10">
          {gateNotice}
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              Activate Jambite {yearLabel} Edition
            </h1>
            <p className="text-sm leading-5 text-muted-foreground">
              To practice official UTME past questions, use the AI tutor, track
              mock scores, and enjoy full offline CBT access, activate your{" "}
              {yearLabel} Edition on this device.
            </p>
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <AppButton
                label="How To"
                tone="ghost"
                onPress={() => setGuideVisible(true)}
              />
            </div>
            <div className="flex-1">
              <AppButton
                label="Activate App"
                onPress={() => setViewMode("form")}
              />
            </div>
          </div>
        </div>

        <WhatsAppFloat />
      </div>
    );
  }

  // --- Form ---
  else {
    screen = (
      <div className="flex h-screen w-full flex-col overflow-hidden bg-background text-foreground">
        <div className="flex-1 overflow-y-auto">
          <div className="mx-auto flex w-full max-w-xl flex-col gap-4 p-6 pb-24">
            <button
              type="button"
              onClick={() => setViewMode("intro")}
              className="flex w-fit items-center gap-2 py-1 text-sm font-medium"
            >
              <ArrowLeft className="h-5 w-5" />
              Back
            </button>

            <SurfaceCard>
              <div className="flex flex-col gap-5">
                {gateNotice}
                <div>
                  <h1 className="text-xl font-semibold tracking-tight">
                    Activate {yearLabel} Edition
                  </h1>
                  <p className="mt-1 text-sm text-muted-foreground">
                    To prepare for the {yearLabel} UTME exams, activate this
                    device with a {yearLabel} Edition code.
                  </p>
                </div>

                {!isEmailVerified && (
                  <div className="flex flex-col gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3">
                    <span className="text-sm font-semibold text-destructive">
                      Email Verification Required
                    </span>
                    <span className="text-xs text-destructive">
                      You must verify your email address before activating.
                      Check your inbox for the verification code sent during
                      sign-up.
                    </span>
                    <AppButton
                      label="Verify Email"
                      tone="ghost"
                      onPress={() => navigate("/auth")}
                    />
                  </div>
                )}

                {/* Product ID — shared with the guide modal */}
                <ProductIdBox productId={productId} />

                {/* Guide link */}
                <button
                  type="button"
                  onClick={() => setGuideVisible(true)}
                  className="flex items-center justify-between rounded-2xl border border-border bg-muted/40 p-2"
                >
                  <span className="flex flex-1 items-center gap-2">
                    <HelpCircle
                      className="h-4 w-4"
                      style={{ color: "var(--color-tint-text)" }}
                    />
                    <span className="flex-1 text-xs font-medium">
                      How to get an activation key on your own
                    </span>
                  </span>
                  <span
                    className="text-xs font-bold"
                    style={{ color: "var(--color-tint-text)" }}
                  >
                    View Guide
                  </span>
                </button>

                {/* Code input */}
                <div className="flex flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-muted-foreground">
                      Activation code
                    </span>
                    <button
                      type="button"
                      onClick={() => void pasteCode()}
                      className="flex items-center gap-1.5 rounded-lg bg-muted px-2.5 py-1 text-xs font-medium"
                    >
                      <Copy
                        className="h-3.5 w-3.5"
                        style={{ color: "var(--color-tint-text)" }}
                      />
                      Paste
                    </button>
                  </div>
                  <input
                    value={code}
                    onChange={(e) => handleCodeChange(e.target.value)}
                    autoCapitalize="characters"
                    placeholder="XXXX-XXXX-XXXX"
                    className="w-full rounded-2xl border border-input bg-background p-3 font-mono text-sm text-foreground outline-none focus:ring-1 focus:ring-ring"
                  />
                </div>

                {error && (
                  <div className="rounded-2xl border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                    {error}
                  </div>
                )}

                <AppButton
                  label={
                    isEmailVerified
                      ? `Unlock ${yearLabel} Edition`
                      : "Verify email to unlock"
                  }
                  loading={submitting}
                  disabled={
                    !code.trim() || !productId || submitting || !isEmailVerified
                  }
                  onPress={handleActivate}
                />
              </div>
            </SurfaceCard>
          </div>
        </div>

        <WhatsAppFloat />
      </div>
    );
  }

  // One guide modal mount serves both entry points. Its Proceed handler opens
  // the activation portal for both paths before showing the code-entry form.
  return (
    <>
      {screen}
      <ActivationGuideModal
        visible={guideVisible}
        onClose={() => setGuideVisible(false)}
        onProceedToActivate={() => setViewMode("form")}
        productId={productId}
        editionYear={editionYear}
      />
    </>
  );
}
