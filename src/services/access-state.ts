/**
 * Single source of truth for connectivity hints on desktop.
 *
 * `navigator.onLine === false` is reliable; `true` is only a hint (MDN). The
 * status NEVER gates local practice or any other feature — it only changes
 * which message the AI review shows. Unknown is treated as online.
 */
export type NetworkStatus = "online" | "offline" | "unknown";

export interface AccessState {
  status: NetworkStatus;
  isOnline: boolean;
}

type Listener = (status: NetworkStatus) => void;

const listeners = new Set<Listener>();
let installed = false;
let current: NetworkStatus = readInitialStatus();

function readInitialStatus(): NetworkStatus {
  if (typeof navigator === "undefined") return "unknown";
  return navigator.onLine === false ? "offline" : "online";
}

function publish(status: NetworkStatus) {
  if (current === status) return;
  current = status;
  for (const listener of listeners) listener(status);
}

/** Install the ONE pair of online/offline listeners for the whole app. */
export function installAccessStateListeners(): () => void {
  if (installed || typeof window === "undefined") return () => {};
  installed = true;

  const onOnline = () => publish("online");
  const onOffline = () => publish("offline");
  window.addEventListener("online", onOnline);
  window.addEventListener("offline", onOffline);

  return () => {
    window.removeEventListener("online", onOnline);
    window.removeEventListener("offline", onOffline);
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
    // Unknown is deliberately treated as online.
    isOnline: current !== "offline",
  };
}
