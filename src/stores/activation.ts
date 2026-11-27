import { create } from "zustand";
import {
  checkActivationStatus,
  getProductId,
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
  isLoading: boolean;
  productId: string;
  checkActivation: () => Promise<boolean>;
  submitCode: (code: string) => Promise<ActivationSubmitResult>;
}

export const useActivationStore = create<ActivationState>((set) => ({
  isActivated: false,
  isLoading: true,
  productId: "",

  checkActivation: async () => {
    set({ isLoading: true });
    try {
      const [isActivated, productId] = await Promise.all([
        checkActivationStatus(),
        getProductId(),
      ]);
      set({ isActivated, isLoading: false, productId });
      return isActivated;
    } catch (error) {
      console.error("Failed to check activation:", error);
      set({ isActivated: false, isLoading: false });
      return false;
    }
  },

  submitCode: async (code: string) => {
    let productId = useActivationStore.getState().productId;
    if (!productId) {
      productId = await getProductId();
      set({ productId });
    }
    if (!productId) {
      return {
        success: false,
        errorMessage:
          "This device's Product ID is unavailable. Please restart the app and try again.",
      };
    }

    const result = await verifyActivationCode(productId, code);
    if (!result.valid) {
      set({ isActivated: false });
      return {
        success: false,
        requiresReactivation: result.requiresReactivation,
        reason: result.reason,
        networkError: result.networkError,
        errorMessage: result.errorMessage,
      };
    }

    await storeActivation(productId, code, result.expiresAt);
    set({ isActivated: true, productId });
    return { success: true };
  },
}));
