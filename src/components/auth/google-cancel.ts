import { invoke } from "@tauri-apps/api/core";
import { cancelGoogleSignIn as cancelServiceGoogleSignIn } from "@/services/oauth";
import { useAuthStore } from "@/stores/auth";

/**
 * A7: stop the in-flight Google flow when the user cancels. Prefer a store
 * action when one exists; otherwise invalidate the service waiter and ask the
 * Rust side to cancel the active flow (recording its typed `cancelled`
 * outcome, so a late browser result can never complete a sign-in).
 * The caller owns the "Google sign-in was cancelled." copy.
 */
export async function cancelGoogleSignIn(): Promise<void> {
  const state = useAuthStore.getState() as unknown as {
    cancelGoogle?: () => void | Promise<void>;
    cancelGoogleSignIn?: () => void | Promise<void>;
    googleFlowId?: string | null;
  };

  const storeCancel = state.cancelGoogle ?? state.cancelGoogleSignIn;
  if (typeof storeCancel === "function") {
    await storeCancel();
    return;
  }

  const flowId = state.googleFlowId ?? undefined;

  try {
    await cancelServiceGoogleSignIn(flowId ?? "");
  } catch {
    // The command below still stops the flow and records a cancelled outcome.
  }

  // Omitting flowId lets Rust resolve the single active flow.
  await invoke("cancel_google_oauth", flowId ? { flowId } : {});
}
