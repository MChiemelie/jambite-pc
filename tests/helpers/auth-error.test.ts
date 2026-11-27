import { describe, expect, it } from "vitest";
import { formatAuthErrorMessage } from "@/helpers/auth-error";

const FALLBACK = "An error occurred during authentication. Please try again.";

describe("formatAuthErrorMessage", () => {
  it("returns the fallback for empty errors", () => {
    expect(formatAuthErrorMessage(null)).toBe(FALLBACK);
    expect(formatAuthErrorMessage(undefined)).toBe(FALLBACK);
  });

  it("maps invalid tokens/OTPs to a friendly message", () => {
    expect(formatAuthErrorMessage({ message: "invalid token" })).toContain(
      "incorrect or has expired",
    );
    expect(formatAuthErrorMessage({ message: "invalid secret" })).toContain(
      "incorrect or has expired",
    );
  });

  it("maps unauthenticated errors", () => {
    expect(
      formatAuthErrorMessage({ message: "missing scope", code: 401 }),
    ).toContain("session is invalid");
  });

  it("maps rate limiting", () => {
    expect(
      formatAuthErrorMessage({ message: "Too many requests", code: 429 }),
    ).toContain("Too many attempts");
  });

  it("maps network errors", () => {
    expect(
      formatAuthErrorMessage({ message: "Failed to fetch", code: 0 }),
    ).toContain("internet connection");
    expect(formatAuthErrorMessage({ message: "Network error" })).toContain(
      "internet connection",
    );
  });

  it("maps duplicate accounts", () => {
    expect(
      formatAuthErrorMessage({ message: "user_already_exists", code: 409 }),
    ).toContain("already exists");
  });

  it("maps unknown users", () => {
    expect(formatAuthErrorMessage({ message: "user_not_found" })).toContain(
      "No account found",
    );
  });

  it("passes through short, readable messages", () => {
    expect(
      formatAuthErrorMessage({ message: "Email or password is incorrect." }),
    ).toBe("Email or password is incorrect.");
  });

  it("hides technical jargon behind the fallback", () => {
    expect(
      formatAuthErrorMessage({
        message: "SQLITE_ERROR: no such column: users.$id",
      }),
    ).toBe(FALLBACK);
  });
});
