import { describe, expect, it } from "vitest";

import { isActivationRecordActive } from "@/helpers/gate";

describe("isActivationRecordActive (local, offline-safe)", () => {
  const now = new Date("2026-11-16T12:00:00.000Z").getTime();

  it("is false when the device has never been activated", () => {
    expect(isActivationRecordActive(null, 2026, now)).toBe(false);
    expect(
      isActivationRecordActive(
        { isActivated: 0, majorVersion: 2026, expiresAt: null },
        2026,
        now,
      ),
    ).toBe(false);
  });

  it("is true for the current edition inside the one-year window", () => {
    const record = {
      isActivated: 1,
      majorVersion: 2026,
      expiresAt: "2027-11-16T12:00:00.000Z",
    };
    expect(isActivationRecordActive(record, 2026, now)).toBe(true);
  });

  it("is false for an older edition (annual re-activation)", () => {
    const record = {
      isActivated: 1,
      majorVersion: 2025,
      expiresAt: "2027-11-16T12:00:00.000Z",
    };
    expect(isActivationRecordActive(record, 2026, now)).toBe(false);
  });

  it("is false once expiresAt has passed, even on the same edition", () => {
    const record = {
      isActivated: 1,
      majorVersion: 2026,
      expiresAt: "2026-11-15T12:00:00.000Z",
    };
    expect(isActivationRecordActive(record, 2026, now)).toBe(false);
  });

  it("is true when there is no server expiresAt", () => {
    expect(
      isActivationRecordActive(
        { isActivated: 1, majorVersion: 2026, expiresAt: null },
        2026,
        now,
      ),
    ).toBe(true);
  });
});
