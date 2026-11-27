import { ArrowLeft, Check, Copy, HelpCircle, KeyRound } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { AppButton, LoadingBlock, SurfaceCard } from "@/components/custom/ui";
import WhatsAppFloat from "@/components/custom/whatsapp-float";
import { ActivationGuideModal } from "@/components/jambite/activation-guide-modal";
import { getEditionYear, normalizeCode } from "@/services/activation";
import { useActivationStore } from "@/stores/activation";
import { useAuthStore } from "@/stores/auth";

/**
 * Activation screen — the only activation surface in the app (mobile parity).
 * Reached from the Practice page gate; unlocks CBT practice for this device.
 */
export default function ActivationPage() {
  const navigate = useNavigate();
  const user = useAuthStore((s) => s.user);
  const isEmailVerified = Boolean(user?.emailVerified);

  const isActivated = useActivationStore((s) => s.isActivated);
  const isLoading = useActivationStore((s) => s.isLoading);
  const productId = useActivationStore((s) => s.productId);
  const checkActivation = useActivationStore((s) => s.checkActivation);
  const submitCode = useActivationStore((s) => s.submitCode);

  const [viewMode, setViewMode] = useState<"intro" | "form">("intro");
  const [guideVisible, setGuideVisible] = useState(false);
  const [code, setCode] = useState("");
  const [editionYear, setEditionYear] = useState(2026);
  const [copied, setCopied] = useState(false);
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
    if (!isLoading && isActivated) {
      navigate("/practice", { replace: true });
    }
  }, [isActivated, isLoading, navigate]);

  const copyProductId = async () => {
    if (!productId) return;
    try {
      await navigator.clipboard.writeText(productId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — the ID is selectable.
    }
  };

  const pasteCode = async () => {
    try {
      const text = await navigator.clipboard.readText();
      if (text) {
        setCode(normalizeCode(text));
        setError(null);
      }
    } catch {
      // Clipboard permission denied — the user can type the code.
    }
  };

  const handleCodeChange = (value: string) => {
    setCode(normalizeCode(value));
    if (error) setError(null);
  };

  const handleActivate = async () => {
    if (!isEmailVerified) {
      setError(
        "Please verify your email address before activating. Check your inbox for the verification code sent during sign-up.",
      );
      return;
    }
    if (!code.trim()) {
      setError("Enter your activation code.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const result = await submitCode(code.trim());
      if (!result.success) {
        if (result.networkError) {
          setError(
            result.errorMessage ||
              "Could not reach the activation server. Check your internet connection and try again.",
          );
        } else if (result.requiresReactivation) {
          setError(
            result.reason ||
              `Activation is for a different edition. Please activate for the ${editionYear} Edition.`,
          );
        } else {
          setError(
            "This activation code is not valid for this Product ID or the " +
              `${editionYear} Edition.`,
          );
        }
      } else {
        navigate("/practice", { replace: true });
      }
    } catch (e: any) {
      setError(e?.message || "Activation failed. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  if (isLoading) {
    return <LoadingBlock label="Checking activation..." />;
  }

  // --- Intro ---
  if (viewMode === "intro") {
    return (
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
          <div className="flex flex-col gap-2">
            <h1 className="text-2xl font-semibold tracking-tight">
              Activate Jambite {editionYear} Edition
            </h1>
            <p className="text-sm leading-5 text-muted-foreground">
              To practice official UTME past questions, use the AI tutor, track
              mock scores, and enjoy full offline CBT access, activate your{" "}
              {editionYear} Edition on this device.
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
        <ActivationGuideModal
          visible={guideVisible}
          onClose={() => setGuideVisible(false)}
          onProceedToActivate={() => setViewMode("form")}
          productId={productId}
          editionYear={editionYear}
        />
      </div>
    );
  }

  // --- Form ---
  return (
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
              <div>
                <h1 className="text-xl font-semibold tracking-tight">
                  Activate {editionYear} Edition
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  To prepare for the {editionYear} UTME exams, activate your app
                  edition once!
                </p>
              </div>

              {!isEmailVerified && (
                <div className="flex flex-col gap-2 rounded-xl border border-destructive/20 bg-destructive/5 px-4 py-3">
                  <span className="text-sm font-semibold text-destructive">
                    Email Verification Required
                  </span>
                  <span className="text-xs text-destructive">
                    You must verify your email address before activating. Check
                    your inbox for the verification code sent during sign-up.
                  </span>
                  <AppButton
                    label="Verify Email"
                    tone="ghost"
                    onPress={() => navigate("/auth")}
                  />
                </div>
              )}

              {/* Product ID */}
              <div className="flex flex-col gap-2 rounded-2xl bg-muted/40 p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium uppercase tracking-widest text-muted-foreground">
                    Product ID
                  </span>
                  <button
                    type="button"
                    onClick={copyProductId}
                    disabled={!productId}
                    className="flex items-center gap-1.5 rounded-lg border border-border px-2.5 py-1.5 text-xs font-medium disabled:opacity-40"
                    style={{
                      backgroundColor: copied
                        ? "var(--color-success-bg)"
                        : "transparent",
                    }}
                  >
                    {copied ? (
                      <Check
                        className="h-3.5 w-3.5"
                        style={{ color: "var(--color-tint-text)" }}
                      />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
                <span className="select-all font-mono text-base font-semibold tracking-wider">
                  {productId || "Preparing product ID..."}
                </span>
                <span className="text-xs leading-6 text-muted-foreground">
                  Copy this Product ID to generate your activation key online or
                  via an agent.
                </span>
              </div>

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
                    onClick={pasteCode}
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
                    ? `Unlock ${editionYear} Edition`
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
      <ActivationGuideModal
        visible={guideVisible}
        onClose={() => setGuideVisible(false)}
        onProceedToActivate={() => {}}
        productId={productId}
        editionYear={editionYear}
      />
    </div>
  );
}
