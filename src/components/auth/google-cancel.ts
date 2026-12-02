import { invoke } from '@tauri-apps/api/core';
import { cancelGoogleSignIn as cancelServiceGoogleSignIn } from '@/services/oauth';
import { useAuthStore } from '@/stores/auth';

export async function cancelGoogleSignIn(): Promise<void> {
  const state = useAuthStore.getState() as unknown as { cancelGoogle?: () => void | Promise<void>; cancelGoogleSignIn?: () => void | Promise<void>; googleFlowId?: string | null };

  const storeCancel = state.cancelGoogle ?? state.cancelGoogleSignIn;
  if (typeof storeCancel === 'function') {
    await storeCancel();
    return;
  }

  const flowId = state.googleFlowId ?? undefined;

  try {
    await cancelServiceGoogleSignIn(flowId ?? '');
  } catch {}

  await invoke('cancel_google_oauth', flowId ? { flowId } : {});
}