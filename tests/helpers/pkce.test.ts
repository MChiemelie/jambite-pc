import { describe, expect, it } from "vitest";
import {
  base64UrlEncode,
  generateCodeChallenge,
  generateCodeVerifier,
  generateOAuthState,
  sha256Bytes,
} from "@/helpers/pkce";

describe("sha256Bytes", () => {
  it("matches the FIPS 180-4 vector for 'abc'", () => {
    const digest = sha256Bytes(new TextEncoder().encode("abc"));
    expect(Buffer.from(digest).toString("hex")).toBe(
      "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad",
    );
  });

  it("matches the vector for the empty string", () => {
    const digest = sha256Bytes(new Uint8Array(0));
    expect(Buffer.from(digest).toString("hex")).toBe(
      "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    );
  });

  it("handles inputs longer than one block", () => {
    const digest = sha256Bytes(new TextEncoder().encode("a".repeat(200)));
    expect(Buffer.from(digest).toString("hex")).toBe(
      "c2a908d98f5df987ade41b5fce213067efbcc21ef2240212a41e54b5e7c28ae5",
    );
  });
});

describe("base64UrlEncode", () => {
  it("encodes without padding", () => {
    expect(base64UrlEncode(new Uint8Array([1, 2, 3]))).toBe("AQID");
    expect(base64UrlEncode(new Uint8Array([251, 255, 191]))).toBe("-_-_");
  });
});

describe("PKCE", () => {
  it("produces a 64-character verifier from the allowed alphabet", () => {
    const verifier = generateCodeVerifier();
    expect(verifier).toHaveLength(64);
    expect(verifier).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it("derives the RFC 7636 appendix B challenge", async () => {
    const challenge = await generateCodeChallenge(
      "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk",
    );
    expect(challenge).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
  });

  it("generates an unguessable state value", () => {
    const first = generateOAuthState();
    const second = generateOAuthState();
    expect(first).not.toBe(second);
    expect(first.length).toBeGreaterThanOrEqual(32);
  });
});
