export type NetworkStatus = 'online' | 'offline' | 'unknown';

export interface AccessState {
  status: NetworkStatus;
  isOnline: boolean;
}

type Listener = (status: NetworkStatus) => void;

const listeners = new Set<Listener>();
let installed = false;
let current: NetworkStatus = readInitialStatus();

function readInitialStatus(): NetworkStatus {
  if (typeof navigator === 'undefined') return 'unknown';
  return navigator.onLine === false ? 'offline' : 'online';
}

function publish(status: NetworkStatus) {
  if (current === status) return;
  current = status;
  for (const listener of listeners) listener(status);
}

export function installAccessStateListeners(): () => void {
  if (installed || typeof window === 'undefined') return () => {};
  installed = true;

  const onOnline = () => publish('online');
  const onOffline = () => publish('offline');
  window.addEventListener('online', onOnline);
  window.addEventListener('offline', onOffline);

  return () => {
    window.removeEventListener('online', onOnline);
    window.removeEventListener('offline', onOffline);
    installed = false;
  };
}

export function getNetworkStatus(): NetworkStatus {
  return current;
}

export function subscribeNetworkStatus(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function readAccessState(): AccessState {
  return {
    status: current,

    isOnline: current !== 'offline'
  };
}