import { describe, expect, it } from "vitest";
import { normalizeCode, normalizeProductId } from "@/services/activation";

describe("normalizeCode", () => {
  it("strips non-alphanumeric characters", () => {
    expect(normalizeCode("ABC-123_xyz")).toBe("ABC123XYZ");
  });

  it("converts to uppercase", () => {
    expect(normalizeCode("abc-def")).toBe("ABCDEF");
  });

  it("handles empty string", () => {
    expect(normalizeCode("")).toBe("");
  });
});

describe("normalizeProductId", () => {
  it("formats unhyphenated 16-char product IDs with hyphens", () => {
    expect(normalizeProductId("ABCD1234EFGH5678")).toBe("ABCD-1234-EFGH-5678");
  });

  it("normalizes lowercase hyphenated product IDs to uppercase", () => {
    expect(normalizeProductId("abcd-1234-efgh-5678")).toBe(
      "ABCD-1234-EFGH-5678",
    );
  });

  it("handles empty string", () => {
    expect(normalizeProductId("")).toBe("");
  });
});
