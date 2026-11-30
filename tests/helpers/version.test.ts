import { describe, expect, it } from "vitest";
import { compareMajorVersions, getMajorVersion } from "@/helpers/version";

describe("getMajorVersion", () => {
  it("reads the leading numeric component", () => {
    expect(getMajorVersion("2026.1.0")).toBe(2026);
    expect(getMajorVersion("2027.0.0-beta.1")).toBe(2027);
    expect(getMajorVersion("2")).toBe(2);
    expect(getMajorVersion(" 2026.10.3 ")).toBe(2026);
  });

  it("fails closed on missing or malformed input", () => {
    expect(getMajorVersion("")).toBeNull();
    expect(getMajorVersion(null)).toBeNull();
    expect(getMajorVersion(undefined)).toBeNull();
    expect(getMajorVersion("v2026.1.0")).toBeNull();
    expect(getMajorVersion("latest")).toBeNull();
  });
});

describe("compareMajorVersions", () => {
  it("flags only a higher major as a new annual edition", () => {
    expect(compareMajorVersions("2026.1.0", "2027.0.0")).toEqual({
      currentMajorVersion: 2026,
      latestMajorVersion: 2027,
      isNewAnnualEdition: true,
    });
    expect(compareMajorVersions("2026.1.0", "2026.9.9")).toEqual({
      currentMajorVersion: 2026,
      latestMajorVersion: 2026,
      isNewAnnualEdition: false,
    });
    expect(compareMajorVersions("2027.0.0", "2026.9.9")).toEqual({
      currentMajorVersion: 2027,
      latestMajorVersion: 2026,
      isNewAnnualEdition: false,
    });
  });

  it("returns null when either version cannot be parsed", () => {
    expect(compareMajorVersions("unknown", "2027.0.0")).toBeNull();
    expect(compareMajorVersions("2026.1.0", "")).toBeNull();
  });
});
