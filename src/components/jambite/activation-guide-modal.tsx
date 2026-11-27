import {
  Check,
  Copy,
  ExternalLink,
  KeyRound,
  MessageCircle,
  Store,
  X,
} from "lucide-react";
import { useState } from "react";
import { AppButton, SurfaceCard } from "@/components/custom/ui";
import { ACTIVATE_URL } from "@/libraries/config";

const ACTIVATION_PORTAL_URL = ACTIVATE_URL;
const WHATSAPP_SUPPORT_URL =
  "https://chat.whatsapp.com/HoswIFgOeKC5RebsUQzvgj?s=sh&p=a&ilr=1";

interface ActivationGuideModalProps {
  visible: boolean;
  onClose: () => void;
  onProceedToActivate: () => void;
  productId: string;
  editionYear?: number;
}

const STEPS = [
  {
    n: 1,
    title: "Copy your Product ID",
    desc: "Every device has a unique ID needed to generate your activation key.",
  },
  {
    n: 2,
    title: "Visit the Activation Portal",
    desc: "Go to the official portal to paste your Product ID and make payment.",
  },
  {
    n: 3,
    title: "Get your 16-character Code",
    desc: "Your unique key (XXXX-XXXX-XXXX) will be generated instantly.",
  },
  {
    n: 4,
    title: "Enter Code & Start Practicing",
    desc: "Return here, tap 'Activate App', paste your code, and enjoy offline CBT!",
  },
];

/**
 * Step-by-step activation guide. Ported from the mobile app so both clients
 * explain the same flow.
 */
export function ActivationGuideModal({
  visible,
  onClose,
  onProceedToActivate,
  productId,
  editionYear = 2026,
}: ActivationGuideModalProps) {
  const [copied, setCopied] = useState(false);

  if (!visible) return null;

  const copyProductId = async () => {
    if (!productId) return;
    try {
      await navigator.clipboard.writeText(productId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard unavailable — the ID is selectable so the user can copy manually.
    }
  };

  const openPortal = () => {
    window.open(ACTIVATION_PORTAL_URL, "_blank", "noopener,noreferrer");
  };

  const openSupport = () => {
    window.open(WHATSAPP_SUPPORT_URL, "_blank", "noopener,noreferrer");
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4">
      <SurfaceCard className="flex max-h-[92vh] w-full max-w-[440px] flex-col gap-4 overflow-y-auto">
        {/* Header */}
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-3">
            <div
              className="flex h-9 w-9 items-center justify-center rounded-full"
              style={{
                backgroundColor:
                  "color-mix(in srgb, var(--color-tint) 15%, transparent)",
              }}
            >
              <KeyRound
                className="h-5 w-5"
                style={{ color: "var(--color-tint-text)" }}
              />
            </div>
            <div>
              <h2 className="text-lg font-semibold tracking-tight">
                How to Activate Jambite
              </h2>
              <p className="text-xs text-muted-foreground">
                Follow these 4 steps to unlock the {editionYear} Edition.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded p-1 text-muted-foreground hover:text-foreground"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Steps */}
        <div className="flex flex-col gap-2">
          {STEPS.map((step) => (
            <div
              key={step.n}
              className="flex flex-col gap-1 rounded-xl border border-border bg-muted/40 px-3 py-2"
            >
              <div className="flex items-center gap-2">
                <span
                  className="flex h-[18px] w-[18px] items-center justify-center rounded-full text-[10px] font-bold text-white"
                  style={{ backgroundColor: "var(--color-tint)" }}
                >
                  {step.n}
                </span>
                <span className="text-sm font-semibold">{step.title}</span>
              </div>
              <p className="text-xs leading-4 text-muted-foreground">
                {step.desc}
              </p>

              {step.n === 1 && (
                <div className="mt-1 flex items-center justify-between gap-2 rounded-lg border border-border bg-background px-2 py-1">
                  <span className="select-all font-mono text-xs tracking-wider">
                    {productId || "Preparing ID..."}
                  </span>
                  <button
                    type="button"
                    onClick={copyProductId}
                    disabled={!productId}
                    className="flex items-center gap-1 rounded-md border border-border px-2 py-1 text-xs font-medium disabled:opacity-40"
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
              )}

              {step.n === 2 && (
                <button
                  type="button"
                  onClick={openPortal}
                  className="mt-1 flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-semibold"
                  style={{
                    borderColor:
                      "color-mix(in srgb, var(--color-tint) 35%, transparent)",
                    backgroundColor:
                      "color-mix(in srgb, var(--color-tint) 12%, transparent)",
                    color: "var(--color-tint-text)",
                  }}
                >
                  {ACTIVATION_PORTAL_URL}
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>

        {/* Offline option */}
        <div className="flex flex-col gap-1 rounded-xl border border-border bg-muted/40 px-3 py-2">
          <div className="flex items-center gap-1.5">
            <Store
              className="h-3.5 w-3.5"
              style={{ color: "var(--color-tint-text)" }}
            />
            <span className="text-[11px] font-bold uppercase tracking-wide">
              Offline Option: Cyber Cafés & Agents
            </span>
          </div>
          <p className="text-[11px] leading-4 text-muted-foreground">
            Official scratch cards and PINs are also available from accredited
            tutorial centers and agents.
          </p>
        </div>

        {/* Support */}
        <button
          type="button"
          onClick={openSupport}
          className="flex items-center justify-between rounded-xl border border-border bg-muted/40 px-3 py-2"
        >
          <span className="flex items-center gap-2">
            <MessageCircle className="h-4 w-4 text-green-500" />
            <span className="text-xs font-medium">
              Need assistance? Chat with Jambite Support
            </span>
          </span>
          <ExternalLink className="h-3 w-3 text-muted-foreground" />
        </button>

        {/* Actions */}
        <div className="flex flex-col gap-2">
          <AppButton
            label="I Have a Code / Activate Now"
            onPress={() => {
              onClose();
              onProceedToActivate();
            }}
          />
          <AppButton label="Close" tone="ghost" onPress={onClose} />
        </div>
      </SurfaceCard>
    </div>
  );
}
