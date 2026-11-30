import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const svc = vi.hoisted(() => ({
  getEditionYear: vi.fn(),
  evaluatePracticeGate: vi.fn(),
  getProductId: vi.fn(),
  getActivationState: vi.fn(),
  verifyActivationCode: vi.fn(),
  storeActivation: vi.fn(),
}));

const auth = vi.hoisted(() => ({
  user: { id: "u1", email: "u@example.com", emailVerified: true } as {
    id: string;
    email: string;
    emailVerified: boolean;
  },
}));

vi.mock("@/services/activation", () => ({
  ...svc,
  normalizeCode: (v: string) => v.replace(/[^A-Z0-9]/gi, "").toUpperCase(),
  normalizeProductId: (v: string) => v.trim().toUpperCase(),
}));
vi.mock("@/libraries/open-url", () => ({ openExternalUrl: vi.fn() }));
vi.mock("@/components/custom/whatsapp-float", () => ({ default: () => null }));
vi.mock("@/stores/auth", () => ({
  useAuthStore: (selector: (s: unknown) => unknown) =>
    selector({ user: auth.user }),
}));

import { openExternalUrl } from "@/libraries/open-url";
import ActivationPage from "@/pages/Activation";
import { useActivationStore } from "@/stores/activation";

const PID = "ABCD-1234-EFGH-5678";

function renderPage() {
  return render(
    <MemoryRouter>
      <ActivationPage />
    </MemoryRouter>,
  );
}

async function renderReady() {
  await act(async () => {
    renderPage();
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  auth.user.emailVerified = true;
  svc.getEditionYear.mockResolvedValue(2026);
  svc.getProductId.mockResolvedValue(PID);
  svc.evaluatePracticeGate.mockResolvedValue({
    allowed: false,
    reason: "inactive",
  });
  svc.getActivationState.mockResolvedValue({
    id: 1,
    productId: PID,
    activationCode: null,
    activatedAt: null,
    expiresAt: null,
    appVersion: "2026.1.0",
    buildNumber: null,
    majorVersion: 2026,
    isActivated: 0,
  });
  useActivationStore.setState({
    isActivated: false,
    reason: "inactive",
    isLoading: false,
    productId: PID,
  });
});

afterEach(() => {
  cleanup();
});

describe("Activation page states", () => {
  it("shows the intro and opens the guide with accurate Windows copy", async () => {
    await renderReady();
    expect(
      screen.getByText("Activate Jambite 2026 Edition"),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByText("How To"));
    expect(
      screen.getByText(
        /Get a code on activate\.jambite\.app with this Product ID/,
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        /Enter your 12-character code \(or paste it with dashes\)/,
      ),
    ).toBeInTheDocument();
    await act(async () => {
      fireEvent.click(screen.getByText("I Have a Code / Activate Now"));
    });
    expect(openExternalUrl).toHaveBeenCalledWith(
      "https://activate.jambite.app",
    );
  });

  it("shows the form, validates 12 characters and maps failures", async () => {
    await renderReady();
    fireEvent.click(screen.getByText("Activate App"));
    const input = screen.getByPlaceholderText("XXXX-XXXX-XXXX");
    fireEvent.change(input, { target: { value: "abc-def" } });
    fireEvent.click(screen.getByText("Unlock 2026 Edition"));
    expect(
      screen.getByText("Enter the 12 characters from your activation code."),
    ).toBeInTheDocument();

    fireEvent.change(input, { target: { value: "AAAA-BBBB-CCCC" } });
    svc.verifyActivationCode.mockResolvedValueOnce({
      valid: false,
      errorMessage:
        "That code doesn't match this Product ID. Check the ID and try again.",
    });
    await act(async () => {
      fireEvent.click(screen.getByText("Unlock 2026 Edition"));
    });
    expect(
      screen.getByText(
        "That code doesn't match this Product ID. Check the ID and try again.",
      ),
    ).toBeInTheDocument();

    svc.verifyActivationCode.mockResolvedValueOnce({
      valid: false,
      requiresReactivation: true,
      reason:
        "Your activation has expired. Please renew your activation to continue.",
      errorMessage:
        "Your activation has expired. Please renew your activation to continue.",
    });
    await act(async () => {
      fireEvent.click(screen.getByText("Unlock 2026 Edition"));
    });
    expect(
      screen.getByText(
        "Your activation has expired. Please renew your activation to continue.",
      ),
    ).toBeInTheDocument();
  });

  it("blocks unverified email accounts", async () => {
    auth.user.emailVerified = false;
    await renderReady();
    fireEvent.click(screen.getByText("Activate App"));
    expect(screen.getByText("Email Verification Required")).toBeInTheDocument();
    expect(screen.getByText("Verify email to unlock")).toBeInTheDocument();
    auth.user.emailVerified = true;
  });

  it.each([
    [
      "error",
      "We couldn't check your activation on this device. Restart the app and try again.",
    ],
    [
      "expired",
      "Your activation has expired. Get a new code for this Product ID.",
    ],
  ])(
    "shows actionable copy for gate reason %s on arrival",
    async (reason, copy) => {
      svc.evaluatePracticeGate.mockResolvedValue({
        allowed: false,
        reason,
      });
      useActivationStore.setState({ reason: reason as never });
      await renderReady();
      expect(screen.getByRole("alert").textContent).toContain(copy);
    },
  );
});
