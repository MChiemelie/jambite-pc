import { ExternalLink, KeyRound, MessageCircle, Store, X } from "lucide-react";
import { AppButton, SurfaceCard } from "@/components/custom/ui";
import { ACTIVATE_URL, WHATSAPP_URL } from "@/libraries/config";
import { openExternalUrl } from "@/libraries/open-url";
import { ProductIdBox } from "./product-id-box";

interface ActivationGuideModalProps {
  visible: boolean;
  onClose: () => void;
  onProceedToActivate: () => void;
  productId: string;
  editionYear: number;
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
    desc: "Get a code on activate.jambite.app with this Product ID. No internet? Ask an accredited agent for a scratch card.",
  },
  {
    n: 3,
    title: "Get your 12-character Code",
    desc: "Enter your 12-character code (or paste it with dashes).",
  },
  {
    n: 4,
    title: "Enter Code & Start Practicing",
    desc: "Return here, tap 'Activate App', paste your code, and enjoy offline CBT!",
  },
];

/**
 * Step-by-step activation guide. Ported from the mobile app so both clients
 * explain the same flow. Proceeding opens the activation portal, then shows
 * this app's code-entry form.
 */
export function ActivationGuideModal({
  visible,
  onClose,
  onProceedToActivate,
  productId,
  editionYear,
}: ActivationGuideModalProps) {
  if (!visible) return null;

  const handleProceed = async () => {
    onClose();
    await openExternalUrl(ACTIVATE_URL);
    onProceedToActivate();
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
                Follow these 4 steps to unlock the {editionYear || ""} Edition.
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

              {step.n === 1 && <ProductIdBox productId={productId} compact />}

              {step.n === 2 && (
                <button
                  type="button"
                  onClick={() => void openExternalUrl(ACTIVATE_URL)}
                  className="mt-1 flex items-center justify-center gap-1.5 rounded-lg border px-2 py-1.5 text-xs font-semibold"
                  style={{
                    borderColor:
                      "color-mix(in srgb, var(--color-tint) 35%, transparent)",
                    backgroundColor:
                      "color-mix(in srgb, var(--color-tint) 12%, transparent)",
                    color: "var(--color-tint-text)",
                  }}
                >
                  activate.jambite.app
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
          onClick={() => void openExternalUrl(WHATSAPP_URL)}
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
            onPress={() => void handleProceed()}
          />
          <AppButton label="Close" tone="ghost" onPress={onClose} />
        </div>
      </SurfaceCard>
    </div>
  );
}
