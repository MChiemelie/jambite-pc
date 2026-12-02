'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { type AccessState, getNetworkStatus, installAccessStateListeners, subscribeNetworkStatus } from '@/services/access-state';

export function useAccessState(): AccessState {
  const status = useSyncExternalStore(subscribeNetworkStatus, getNetworkStatus, () => 'unknown' as const);
  return readAccessStateFor(status);
}

function readAccessStateFor(status: ReturnType<typeof getNetworkStatus>) {
  return { status, isOnline: status !== 'offline' };
}

export function useInstallAccessStateListeners(): void {
  useEffect(() => installAccessStateListeners(), []);
}