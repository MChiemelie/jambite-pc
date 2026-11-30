import { act, cleanup, render } from "@testing-library/react";
import { createElement, useContext } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const net = vi.hoisted(() => ({
  requestAiReview: vi.fn(),
  token: vi.fn(),
}));

vi.mock("@/libraries/web-api", () => ({
  requestAiReview: net.requestAiReview,
  getUserProfile: vi.fn(),
  updateUserProfile: vi.fn(),
  syncPull: vi.fn(),
  syncPush: vi.fn(),
  getLeaderboard: vi.fn(),
  deleteAccount: vi.fn(),
  verifyActivationCode: vi.fn(),
}));
vi.mock("@/libraries/auth", () => ({
  authClient: { token: net.token },
  getSessionWithStatus: vi.fn(),
  getJwt: vi.fn(),
  getSessionAccount: vi.fn(),
}));

import AIReview, { AIContext } from "@/providers/ai";
import {
  getNetworkStatus,
  installAccessStateListeners,
  type NetworkStatus,
  readAccessState,
  subscribeNetworkStatus,
} from "@/services/access-state";
import { useActivationStore } from "@/stores/activation";
import { useAuthStore } from "@/stores/auth";

type Session = "valid" | "expired";

interface Row {
  id: string;
  signedIn: boolean;
  network: NetworkStatus;
  activated: boolean;
  session: Session;
  syncPending: boolean;
  status: NetworkStatus;
  isOnline: boolean;
  aiCopy: string;
  action?: { label: string; to: string };
  aiStatus?: number;
  sessionLost?: boolean;
}

/**
 * The desktop access matrix. Copy is the exact mobile wording from
 * jambite-mobile/contexts/ai.tsx and jambite-pc/src/providers/ai.tsx.
 */
const rows: Row[] = [
  {
    id: "signed out / online / activated / valid",
    signedIn: false,
    network: "online",
    activated: true,
    session: "valid",
    syncPending: false,
    status: "online",
    isOnline: true,
    aiCopy: "Sign in to use AI review.",
  },
  {
    id: "signed out / offline / inactive / expired / sync pending",
    signedIn: false,
    network: "offline",
    activated: false,
    session: "expired",
    syncPending: true,
    status: "offline",
    isOnline: false,
    aiCopy: "You need internet to use AI review.",
  },
  {
    id: "signed in / online / activated / valid",
    signedIn: true,
    network: "online",
    activated: true,
    session: "valid",
    syncPending: false,
    status: "online",
    isOnline: true,
    aiCopy: "AI answer",
  },
  {
    id: "signed in / online / not activated",
    signedIn: true,
    network: "online",
    activated: false,
    session: "valid",
    syncPending: false,
    status: "online",
    isOnline: true,
    aiCopy: "Activate Jambite on this device to use AI review.",
    action: { label: "Activate App", to: "/activate" },
  },
  {
    id: "signed in / offline / activated / sync pending",
    signedIn: true,
    network: "offline",
    activated: true,
    session: "valid",
    syncPending: true,
    status: "offline",
    isOnline: false,
    aiCopy: "You need internet to use AI review.",
  },
  {
    id: "signed in / offline / not activated",
    signedIn: true,
    network: "offline",
    activated: false,
    session: "valid",
    syncPending: false,
    status: "offline",
    isOnline: false,
    // Mobile checks connectivity before activation and auth state.
    aiCopy: "You need internet to use AI review.",
  },
  {
    id: "signed in / unknown network / activated",
    signedIn: true,
    network: "unknown",
    activated: true,
    session: "valid",
    syncPending: false,
    status: "online",
    isOnline: true,
    aiCopy: "AI answer",
  },
  {
    id: "signed in / online / activated / expired JWT (401)",
    signedIn: true,
    network: "online",
    activated: true,
    session: "expired",
    syncPending: false,
    status: "online",
    isOnline: true,
    aiCopy: "Sign in again to use AI review.",
    aiStatus: 401,
    sessionLost: true,
  },
  {
    id: "signed in / online hint but request failed (status 0)",
    signedIn: true,
    network: "online",
    activated: true,
    session: "valid",
    syncPending: false,
    status: "online",
    isOnline: true,
    aiCopy: "You need internet to use AI review.",
    aiStatus: 0,
  },
  {
    id: "signed in / offline / expired JWT — offline copy wins",
    signedIn: true,
    network: "offline",
    activated: true,
    session: "expired",
    syncPending: true,
    status: "offline",
    isOnline: false,
    aiCopy: "You need internet to use AI review.",
  },
  {
    id: "signed out / unknown network",
    signedIn: false,
    network: "unknown",
    activated: false,
    session: "expired",
    syncPending: false,
    status: "online",
    isOnline: true,
    // Mobile checks activation before the missing-user branch.
    aiCopy: "Activate Jambite on this device to use AI review.",
    action: { label: "Activate App", to: "/activate" },
  },
];

let seenMessages: Array<{
  role: string;
  content: string;
  action?: { label: string; to: string };
}> = [];

function Harness() {
  const ctx = useContext(AIContext);
  if (!ctx) throw new Error("AIContext missing");
  seenMessages = ctx.messages;
  return createElement(
    "div",
    null,
    createElement(
      "button",
      {
        id: "ask",
        type: "button",
        onClick: () => ctx.submitNewMessage("explain this"),
      },
      "ask",
    ),
    ctx.messages.map((m, i) =>
      createElement("p", { key: i, "data-role": m.role }, m.content),
    ),
  );
}

async function askAI() {
  await act(async () => {
    const button = document.getElementById("ask") as HTMLButtonElement;
    button.click();
    await Promise.resolve();
    await Promise.resolve();
  });
}

let stopAccessListeners: (() => void) | null = null;

/** Test-only helper: drive the real listener pair instead of a production hook. */
function setTestNetworkStatus(status: NetworkStatus): void {
  window.dispatchEvent(new Event(status === "offline" ? "offline" : "online"));
}

beforeEach(() => {
  vi.clearAllMocks();
  stopAccessListeners = installAccessStateListeners();
  net.requestAiReview.mockResolvedValue({ content: "AI answer" });
  net.token.mockResolvedValue({ data: { token: "jwt" } });
  seenMessages = [];
});

afterEach(() => {
  stopAccessListeners?.();
  stopAccessListeners = null;
  cleanup();
  useAuthStore.setState({ user: null, sessionLost: false });
  useActivationStore.setState({
    isActivated: false,
    reason: "inactive",
    isLoading: false,
  });
});

describe("desktop access-state matrix (status + AI copy)", () => {
  it.each(rows)("$id", async (row) => {
    setTestNetworkStatus(row.network);
    expect(getNetworkStatus()).toBe(row.status);
    expect(readAccessState()).toEqual({
      status: row.status,
      isOnline: row.isOnline,
    });

    useAuthStore.setState({
      user: row.signedIn
        ? ({
            id: "u1",
            userId: "u1",
            email: "u@example.com",
            emailVerified: true,
          } as any)
        : null,
      sessionLost: false,
    });
    useActivationStore.setState({
      isActivated: row.activated,
      reason: row.activated ? "ok" : "inactive",
      isLoading: false,
      productId: "ABCD-1234-EFGH-5678",
    });
    if (row.aiStatus !== undefined) {
      net.requestAiReview.mockResolvedValue({
        error: "request failed",
        status: row.aiStatus,
      });
    }
    // Session validity and sync pending are hints; neither changes the
    // connectivity status or the network copy before an API result arrives.
    expect(readAccessState().status).toBe(row.status);

    render(createElement(AIReview, null, createElement(Harness)));
    await askAI();

    const assistant = [...seenMessages]
      .reverse()
      .find((m) => m.role === "assistant");
    expect(assistant?.content).toBe(row.aiCopy);
    if (row.action) expect(assistant?.action).toEqual(row.action);
    expect(useAuthStore.getState().sessionLost).toBe(Boolean(row.sessionLost));
  });

  it("publishes online/offline events to subscribers and cleans up", () => {
    setTestNetworkStatus("online");
    const seen: NetworkStatus[] = [];
    const unsubscribe = subscribeNetworkStatus((s) => seen.push(s));
    const stop = stopAccessListeners!;

    window.dispatchEvent(new Event("offline"));
    expect(readAccessState()).toEqual({ status: "offline", isOnline: false });
    window.dispatchEvent(new Event("online"));
    expect(readAccessState()).toEqual({ status: "online", isOnline: true });
    expect(seen).toEqual(["offline", "online"]);

    stop();
    window.dispatchEvent(new Event("offline"));
    expect(readAccessState().status).toBe("online");
    unsubscribe();
    window.dispatchEvent(new Event("online"));
    expect(seen).toEqual(["offline", "online"]);
  });

  it("initial status is offline only when navigator.onLine is explicitly false", async () => {
    const original = Object.getOwnPropertyDescriptor(navigator, "onLine");
    try {
      for (const [value, expected] of [
        [false, "offline"],
        [true, "online"],
        [undefined, "online"],
      ] as const) {
        Object.defineProperty(navigator, "onLine", {
          configurable: true,
          value,
        });
        vi.resetModules();
        const fresh = await import("@/services/access-state");
        expect(fresh.readAccessState()).toEqual({
          status: expected,
          isOnline: expected !== "offline",
        });
      }
    } finally {
      if (original) Object.defineProperty(navigator, "onLine", original);
      else delete (navigator as any).onLine;
      vi.resetModules();
    }
  });
});
