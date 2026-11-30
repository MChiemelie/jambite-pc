import { describe, expect, it } from "vitest";
import {
  EMAIL_REQUIRED,
  emailError,
  FORGOT_OTP_FALLBACK,
  FULLNAME_REQUIRED,
  forgotOtpError,
  fullNameError,
  GOOGLE_CANCELLED,
  isValidEmail,
  OTP_REQUIRED,
  otpError,
  PASSWORD_REQUIRED,
  PASSWORD_TOO_SHORT,
  PASSWORDS_MISMATCH,
  passwordError,
  resetPasswordError,
  VERIFY_CODE_FALLBACK,
  verifyEmailSubtitle,
} from "@/helpers/auth-copy";
import {
  formatAuthErrorMessage,
  SIGN_IN_ERROR,
  SignInCredentialsError,
} from "@/helpers/auth-error";

const FALLBACK = "Something went wrong. Try again.";

describe("formatAuthErrorMessage — canonical mobile copy", () => {
  it("uses the fallback for empty errors", () => {
    expect(formatAuthErrorMessage(null)).toBe(FALLBACK);
    expect(formatAuthErrorMessage(undefined, "custom")).toBe("custom");
  });

  it("maps invalid tokens/OTPs to the mobile string", () => {
    expect(formatAuthErrorMessage({ message: "invalid token" })).toBe(
      "That code is wrong or has expired. Check your email or get a new code.",
    );
    expect(formatAuthErrorMessage({ message: "invalid secret" })).toBe(
      "That code is wrong or has expired. Check your email or get a new code.",
    );
  });

  it("maps expired sessions, rate limits and network errors", () => {
    expect(
      formatAuthErrorMessage({ message: "missing scope", code: 401 }),
    ).toBe("Your sign-in has expired. Enter your email to get a new code.");
    expect(
      formatAuthErrorMessage({ message: "Too many requests", code: 429 }),
    ).toBe("Too many tries. Wait a moment and try again.");
    expect(
      formatAuthErrorMessage({ message: "Failed to fetch", code: 0 }),
    ).toBe("Check your internet connection and try again.");
  });

  it("maps invalid emails and Google cancellation", () => {
    expect(formatAuthErrorMessage({ message: "invalid email" })).toBe(
      "Please enter a valid email address.",
    );
    expect(formatAuthErrorMessage(new Error("User cancelled the flow"))).toBe(
      GOOGLE_CANCELLED,
    );
  });

  it("never enumerates accounts", () => {
    expect(
      formatAuthErrorMessage({ message: "user_already_exists", code: 409 }),
    ).toBe(FALLBACK);
    expect(formatAuthErrorMessage({ message: "user_not_found" })).toBe(
      FALLBACK,
    );
    expect(
      formatAuthErrorMessage({ message: "No account found for this email." }),
    ).toBe(FALLBACK);
  });

  it("always collapses a sign-in rejection to the single generic message", () => {
    expect(SIGN_IN_ERROR).toBe("Incorrect email or password.");
    const err = new SignInCredentialsError();
    expect(err.message).toBe(SIGN_IN_ERROR);
    expect(formatAuthErrorMessage(err)).toBe(SIGN_IN_ERROR);
    // Even a second copy of the class (different module instance) is caught.
    expect(
      formatAuthErrorMessage(
        { authType: "sign_in_credentials", message: "user_not_found" },
        "other",
      ),
    ).toBe(SIGN_IN_ERROR);
  });

  it("passes through short readable messages and hides jargon / long text", () => {
    expect(
      formatAuthErrorMessage({ message: "That code is wrong or has expired." }),
    ).toBe("That code is wrong or has expired.");
    expect(
      formatAuthErrorMessage({
        message: "SQLITE_ERROR: no such column: users.$id",
      }),
    ).toBe(FALLBACK);
    expect(formatAuthErrorMessage({ message: "x".repeat(121) })).toBe(FALLBACK);
  });
});

describe("canonical copy and validation", () => {
  it("uses verbatim mobile strings", () => {
    expect(EMAIL_REQUIRED).toBe("Enter a valid email address.");
    expect(PASSWORD_REQUIRED).toBe("Enter your password.");
    expect(FULLNAME_REQUIRED).toBe("Enter your full name.");
    expect(OTP_REQUIRED).toBe("Enter the code from your email.");
    expect(VERIFY_CODE_FALLBACK).toBe("That code could not be verified.");
    expect(FORGOT_OTP_FALLBACK).toBe("That code is wrong or has expired.");
    expect(PASSWORD_TOO_SHORT).toBe("Use at least 8 characters.");
    expect(PASSWORDS_MISMATCH).toBe("Passwords do not match.");
    expect(verifyEmailSubtitle("a@b.com")).toBe("We sent a code to a@b.com.");
  });

  it("validates email, password, name and OTP", () => {
    expect(isValidEmail(" student@example.com ")).toBe(true);
    expect(emailError("bad")).toBe(EMAIL_REQUIRED);
    expect(passwordError("")).toBe(PASSWORD_REQUIRED);
    expect(fullNameError("A")).toBe(FULLNAME_REQUIRED);
    expect(otpError("  ")).toBe(OTP_REQUIRED);
    expect(forgotOtpError("")).toBe("Enter the code.");
  });

  it("validates reset passwords in order", () => {
    expect(resetPasswordError("short", "short")).toBe(PASSWORD_TOO_SHORT);
    expect(resetPasswordError("longenough", "different")).toBe(
      PASSWORDS_MISMATCH,
    );
    expect(resetPasswordError("longenough", "longenough")).toBe(null);
  });
});
