import type { PracticeGateReason } from "@/services/activation";

/** Plain, actionable copy for the remaining activation gate outcomes. */
const ACTIVATION_COPY = {
  error:
    "We couldn't check your activation on this device. Restart the app and try again.",
  expired: "Your activation has expired. Get a new code for this Product ID.",
} as const;

/** A normal, unactivated device has no error to show. */
export function gateReasonCopy(reason: PracticeGateReason): string | null {
  switch (reason) {
    case "error":
    case "expired":
      return ACTIVATION_COPY[reason];
    case "inactive":
    case "ok":
      return null;
  }
}
