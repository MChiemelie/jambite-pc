import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/libraries/auth", () => ({
  getJwt: vi.fn().mockResolvedValue("jwt"),
}));

import { verifyActivationCode } from "@/libraries/web-api";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

beforeEach(() => {
  vi.stubGlobal("fetch", vi.fn());
});

describe("verify mapping", () => {
  it("maps 401 and 429 to distinct, actionable copy", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(json({ valid: false }, 401));
    expect(
      await verifyActivationCode("PID", "CODE", "2026.1.0", 2026),
    ).toMatchObject({
      valid: false,
      errorMessage: "Your session expired. Sign in again and retry.",
    });

    vi.mocked(fetch).mockResolvedValueOnce(
      json({ valid: false, error: "Too many requests" }, 429),
    );
    expect(
      await verifyActivationCode("PID", "CODE", "2026.1.0", 2026),
    ).toMatchObject({
      valid: false,
      errorMessage: "Too many attempts. Wait a minute and try again.",
    });
  });

  it("surfaces requiresReactivation and the server reason", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      json({
        valid: false,
        requiresReactivation: true,
        reason:
          "Your activation has expired. Please renew your activation to continue.",
      }),
    );
    expect(
      await verifyActivationCode("PID", "CODE", "2026.1.0", 2026),
    ).toMatchObject({
      valid: false,
      requiresReactivation: true,
      reason:
        "Your activation has expired. Please renew your activation to continue.",
      errorMessage:
        "Your activation has expired. Please renew your activation to continue.",
    });
  });

  it("treats a valid response as activation without requiring a receipt", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      json({ valid: false, code: "invalid" }),
    );
    expect(
      await verifyActivationCode("PID", "CODE", "2026.1.0", 2026),
    ).toMatchObject({
      valid: false,
      errorMessage:
        "That code doesn't match this Product ID. Check the ID and try again.",
    });

    vi.mocked(fetch).mockResolvedValueOnce(
      json({ valid: true, expiresAt: "2027-01-01T00:00:00Z" }),
    );
    expect(
      await verifyActivationCode("PID", "CODE", "2026.1.0", 2026),
    ).toMatchObject({
      valid: true,
      expiresAt: "2027-01-01T00:00:00Z",
    });
  });

  it("sends the same contract fields as mobile", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(json({ valid: false }));
    await verifyActivationCode("PID", "AA-BB", "2026.1.0", 2026);
    const body = JSON.parse(
      (vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string,
    );
    expect(body).toEqual({
      productId: "PID",
      code: "AA-BB",
      appVersion: "2026.1.0",
      majorVersion: 2026,
    });
  });
});
