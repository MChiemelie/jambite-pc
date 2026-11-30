import { act, cleanup, render, renderHook } from "@testing-library/react";
import { createElement, useContext } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const svc = vi.hoisted(() => ({
  evaluatePracticeGate: vi.fn(),
  getProductId: vi.fn(),
  getActivationState: vi.fn(),
  storeActivation: vi.fn(),
  verifyActivationCode: vi.fn(),
  getEditionYear: vi.fn(),
}));

vi.mock("@/services/activation", () => ({
  evaluatePracticeGate: svc.evaluatePracticeGate,
  getProductId: svc.getProductId,
  getActivationState: svc.getActivationState,
  storeActivation: svc.storeActivation,
  verifyActivationCode: svc.verifyActivationCode,
  getEditionYear: svc.getEditionYear,
  normalizeCode: (v: string) => v.replace(/[^A-Z0-9]/gi, "").toUpperCase(),
  normalizeProductId: (v: string) => v.trim().toUpperCase(),
}));

const net = vi.hoisted(() => ({ requestAiReview: vi.fn(), token: vi.fn() }));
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

import { MemoryRouter, Route, Routes } from "react-router-dom";
import { ActivationPage } from "@/pages";
import { PracticePage } from "@/pages/Practice";
import AIReview, { AIContext } from "@/providers/ai";
import { useActivationStore, usePracticeGate } from "@/stores/activation";
import { useAuthStore } from "@/stores/auth";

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
        onClick: () => ctx.submitNewMessage("hello"),
      },
      "ask",
    ),
  );
}

function resetGate() {
  useActivationStore.setState({
    isActivated: false,
    reason: "inactive",
    isLoading: false,
    productId: "ABCD-1234-EFGH-5678",
  });
}

async function boot(gate: { allowed: boolean; reason: any }) {
  svc.evaluatePracticeGate.mockResolvedValue(gate);
  svc.getProductId.mockResolvedValue("ABCD-1234-EFGH-5678");
  await act(async () => {
    await useActivationStore.getState().checkActivation();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  seenMessages = [];
  resetGate();
  svc.getActivationState.mockResolvedValue({
    id: 1,
    productId: "ABCD-1234-EFGH-5678",
    activationCode: null,
    activatedAt: null,
    expiresAt: null,
    appVersion: "2026.1.0",
    buildNumber: null,
    majorVersion: 2026,
    isActivated: 0,
  });
  useAuthStore.setState({
    user: {
      id: "u1",
      userId: "u1",
      email: "u@example.com",
      emailVerified: true,
    } as any,
    sessionLost: false,
  });
  net.requestAiReview.mockResolvedValue({ content: "AI answer" });
  svc.getEditionYear.mockResolvedValue(2026);
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("activation gate at each moment", () => {
  it("boot checkActivation publishes the exact gate result through usePracticeGate", async () => {
    const { result } = renderHook(() => usePracticeGate());
    expect(result.current).toEqual({
      allowed: false,
      reason: "inactive",
      isLoading: false,
    });

    await boot({ allowed: true, reason: "ok" });
    expect(svc.evaluatePracticeGate).toHaveBeenCalledTimes(1);
    expect(svc.getProductId).toHaveBeenCalledTimes(1);
    expect(result.current).toEqual({
      allowed: true,
      reason: "ok",
      isLoading: false,
    });

    await boot({ allowed: false, reason: "expired" });
    expect(result.current).toEqual({
      allowed: false,
      reason: "expired",
      isLoading: false,
    });
  });

  it("practice route intent redirects to /activate while the gate is loading/denied", async () => {
    svc.evaluatePracticeGate.mockResolvedValue({
      allowed: false,
      reason: "inactive",
    });
    svc.getProductId.mockResolvedValue("PID");
    useActivationStore.setState({ isLoading: true });
    render(
      createElement(
        MemoryRouter,
        { initialEntries: ["/practice"] },
        createElement(
          Routes,
          null,
          createElement(Route, {
            path: "/practice",
            element: createElement(PracticePage),
          }),
          createElement(Route, {
            path: "/activate",
            element: createElement("div", null, "ACTIVATION ROUTE"),
          }),
        ),
      ),
    );
    expect(document.body.textContent).toContain("Checking access...");

    await act(async () => {
      await useActivationStore.getState().checkActivation();
    });
    // Denied gate redirects the practice-route intent to the activation page.
    expect(document.body.textContent).toContain("ACTIVATION ROUTE");
  });

  it("AI review follows the same gate and uses the exact activation copy", async () => {
    await boot({ allowed: false, reason: "inactive" });
    render(createElement(AIReview, null, createElement(Harness)));

    await act(async () => {
      (document.getElementById("ask") as HTMLButtonElement).click();
      await Promise.resolve();
      await Promise.resolve();
    });

    const assistant = [...seenMessages]
      .reverse()
      .find((m) => m.role === "assistant");
    expect(assistant?.content).toBe(
      "Activate Jambite on this device to use AI review.",
    );
    expect(assistant?.action).toEqual({
      label: "Activate App",
      to: "/activate",
    });
    expect(net.requestAiReview).not.toHaveBeenCalled();
  });

  it("activation page rechecks on mount and leaves once the gate opens", async () => {
    await boot({ allowed: false, reason: "inactive" });
    svc.evaluatePracticeGate.mockResolvedValue({
      allowed: false,
      reason: "inactive",
    });
    await act(async () => {
      render(
        createElement(
          MemoryRouter,
          { initialEntries: ["/activate"] },
          createElement(
            Routes,
            null,
            createElement(Route, {
              path: "/activate",
              element: createElement(ActivationPage),
            }),
            createElement(Route, {
              path: "/practice",
              element: createElement("div", null, "PRACTICE ROUTE"),
            }),
          ),
        ),
      );
      await Promise.resolve(); // mount checkActivation settles
    });
    expect(document.body.textContent).toContain(
      "Activate Jambite 2026 Edition",
    );

    svc.evaluatePracticeGate.mockResolvedValue({ allowed: true, reason: "ok" });
    await act(async () => {
      await useActivationStore.getState().checkActivation();
      await Promise.resolve();
    });
    expect(document.body.textContent).toContain("PRACTICE ROUTE");
    expect(svc.evaluatePracticeGate).toHaveBeenCalled();
  });

  it("a rejected verification or a failed local write never leaves allowed true", async () => {
    const { result } = renderHook(() => usePracticeGate());
    await boot({ allowed: true, reason: "ok" });
    expect(result.current.allowed).toBe(true);

    svc.verifyActivationCode.mockResolvedValueOnce({
      valid: false,
      reason: "invalid code",
    });
    let outcome: any;
    await act(async () => {
      outcome = await useActivationStore.getState().submitCode("BAD-CODE");
    });
    expect(outcome).toMatchObject({ success: false });
    expect(result.current).toMatchObject({
      allowed: false,
      reason: "inactive",
    });

    await boot({ allowed: true, reason: "ok" });
    svc.verifyActivationCode.mockResolvedValueOnce({
      valid: true,
      expiresAt: "2027-01-01T00:00:00.000Z",
    });
    svc.storeActivation.mockResolvedValueOnce(false);
    await act(async () => {
      outcome = await useActivationStore.getState().submitCode("GOOD-CODE");
    });
    expect(svc.verifyActivationCode).toHaveBeenCalledWith("GOODCODE");
    expect(svc.storeActivation).toHaveBeenCalledWith(
      "ABCD-1234-EFGH-5678",
      "GOODCODE",
      "2027-01-01T00:00:00.000Z",
    );
    expect(outcome).toMatchObject({ success: false });
    // The failed write must never leave the gate open.
    expect(result.current).toEqual({
      allowed: false,
      reason: "error",
      isLoading: false,
    });
    // The gate is not re-evaluated on a failed write.
    expect(svc.evaluatePracticeGate).toHaveBeenCalledTimes(2); // two boots only
  });
});
