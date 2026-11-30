import { invoke } from "@tauri-apps/api/core";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  getSecureItem,
  removeSecureItem,
  SecureStorageUnavailableError,
  setSecureItem,
} from "@/libraries/secure-store";

const mockedInvoke = vi.mocked(invoke);

function setTauriEnv(enabled: boolean): void {
  if (enabled) {
    (window as any).__TAURI_INTERNALS__ = {};
  } else {
    delete (window as any).__TAURI_INTERNALS__;
  }
}

describe("secure store (fail closed)", () => {
  beforeEach(() => {
    setTauriEnv(true);
    mockedInvoke.mockReset();
  });

  afterEach(() => {
    delete (window as any).__TAURI_INTERNALS__;
    vi.restoreAllMocks();
  });

  it("uses the secure_store_* commands and passes plaintext through", async () => {
    mockedInvoke.mockResolvedValue(undefined as never);
    await setSecureItem("jambite_auth_meta", "plain-value");
    expect(mockedInvoke).toHaveBeenCalledWith("secure_store_set", {
      key: "jambite_auth_meta",
      value: "plain-value",
    });

    mockedInvoke.mockResolvedValue("plain-value" as never);
    await expect(getSecureItem("jambite_auth_meta")).resolves.toBe(
      "plain-value",
    );
    expect(mockedInvoke).toHaveBeenCalledWith("secure_store_get", {
      key: "jambite_auth_meta",
    });

    await removeSecureItem("jambite_auth_meta");
    expect(mockedInvoke).toHaveBeenCalledWith("secure_store_delete", {
      key: "jambite_auth_meta",
    });
  });

  it("throws a typed error when an invoke fails", async () => {
    mockedInvoke.mockRejectedValue(new Error("DPAPI unsealed failed"));
    await expect(setSecureItem("k", "secret")).rejects.toBeInstanceOf(
      SecureStorageUnavailableError,
    );
    await expect(getSecureItem("k")).rejects.toBeInstanceOf(
      SecureStorageUnavailableError,
    );
    await expect(removeSecureItem("k")).rejects.toBeInstanceOf(
      SecureStorageUnavailableError,
    );
  });

  it("never falls back to browser storage or memory", async () => {
    const setItem = vi.spyOn(Storage.prototype, "setItem");
    const getItem = vi.spyOn(Storage.prototype, "getItem");
    mockedInvoke.mockRejectedValue(new Error("no store"));

    await expect(getSecureItem("k")).rejects.toBeInstanceOf(
      SecureStorageUnavailableError,
    );
    expect(setItem).not.toHaveBeenCalled();
    expect(getItem).not.toHaveBeenCalled();
  });

  it("fails closed outside Tauri", async () => {
    setTauriEnv(false);
    await expect(setSecureItem("k", "v")).rejects.toBeInstanceOf(
      SecureStorageUnavailableError,
    );
    await expect(getSecureItem("k")).rejects.toBeInstanceOf(
      SecureStorageUnavailableError,
    );
    expect(mockedInvoke).not.toHaveBeenCalled();
  });
});
