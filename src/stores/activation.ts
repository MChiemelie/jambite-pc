import { create } from "zustand";
import { gateReasonCopy } from "@/helpers/activation-copy";
import {
  evaluatePracticeGate,
  getActivationState,
  getProductId,
  normalizeCode,
  normalizeProductId,
  type PracticeGateReason,
  storeActivation,
  verifyActivationCode,
} from "@/services/activation";

interface ActivationSubmitResult {
  success: boolean;
  requiresReactivation?: boolean;
  reason?: string;
  networkError?: boolean;
  errorMessage?: string;
}

interface ActivationState {
  isActivated: boolean;
  reason: PracticeGateReason;
  isLoading: boolean;
  productId: string;
  checkActivation: () => Promise<boolean>;
  submitCode: (code: string) => Promise<ActivationSubmitResult>;
}

const BLOCKED: PracticeGateReason = "inactive";

export const useActivationStore = create<ActivationState>((set, get) => ({
  isActivated: false,
  reason: BLOCKED,
  isLoading: true,
  productId: "",

  // The store only caches the gate. The local activation_state row is the
  // source of truth, and evaluatePracticeGate() is the only policy.
  checkActivation: async () => {
    set({ isLoading: true });
    try {
      const [gate, productId] = await Promise.all([
        evaluatePracticeGate(),
        getProductId(),
      ]);
      set({
        isActivated: gate.allowed,
        reason: gate.reason,
        isLoading: false,
        productId,
      });
      return gate.allowed;
    } catch {
      set({ isActivated: false, reason: "error", isLoading: false });
      return false;
    }
  },

  submitCode: async (code: string) => {
    const state = await getActivationState();
    const productId = normalizeProductId(state.productId || get().productId);
    set({ productId });
    if (!productId) {
      set({ isActivated: false, reason: BLOCKED });
      return {
        success: false,
        errorMessage: "Activation failed. Please try again.",
      };
    }

    const result = await verifyActivationCode(normalizeCode(code));
    if (!result.valid) {
      set({ isActivated: false, reason: BLOCKED });
      return {
        success: false,
        requiresReactivation: result.requiresReactivation,
        reason: result.reason,
        networkError: result.networkError,
        errorMessage: result.errorMessage,
      };
    }

    const stored = await storeActivation(
      productId,
      normalizeCode(code),
      result.expiresAt,
    );
    if (!stored) {
      set({ isActivated: false, reason: "error" });
      return {
        success: false,
        errorMessage: "Couldn't save your activation. Please try again.",
      };
    }

    // Re-read through the same single gate, never a second policy.
    const gate = await evaluatePracticeGate();
    set({ isActivated: gate.allowed, reason: gate.reason, productId });
    return gate.allowed
      ? { success: true }
      : {
          success: false,
          reason: gate.reason,
          errorMessage:
            gateReasonCopy(gate.reason) ??
            "Activation failed. Please try again.",
        };
  },
}));

/** The one practice-gate selector; components must not read state directly. */
export function usePracticeGate(): {
  allowed: boolean;
  reason: PracticeGateReason;
  isLoading: boolean;
} {
  const isActivated = useActivationStore((s) => s.isActivated);
  const reason = useActivationStore((s) => s.reason);
  const isLoading = useActivationStore((s) => s.isLoading);
  return { allowed: isActivated, reason, isLoading };
}
