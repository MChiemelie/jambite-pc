import { invoke } from "@tauri-apps/api/core";
import { verifyActivationCode as apiVerify } from "@/libraries/web-api";
import { getActivationState, saveActivationState } from "@/services/local-data";

interface AppVersionInfo {
  version: string;
  buildNumber: string;
  majorVersion: number;
}

export function normalizeCode(value: string) {
  return value.replace(/[^A-Z0-9]/gi, "").toUpperCase();
}

export function normalizeProductId(rawValue: string): string {
  if (!rawValue) return "";
  const cleaned = rawValue.replace(/[^A-Z0-9]/gi, "").toUpperCase();
  if (cleaned.length === 16) {
    return `${cleaned.slice(0, 4)}-${cleaned.slice(4, 8)}-${cleaned.slice(8, 12)}-${cleaned.slice(12, 16)}`;
  }
  return rawValue.trim().toUpperCase();
}

async function getAppVersion(): Promise<AppVersionInfo> {
  try {
    return await invoke<AppVersionInfo>("get_app_version");
  } catch (error) {
    console.error("Failed to get app version:", error);
    return { version: "2026.1.0", buildNumber: "1", majorVersion: 2026 };
  }
}

/** The current edition year (major version), floored to 2026. */
export async function getEditionYear(): Promise<number> {
  const { majorVersion } = await getAppVersion();
  return majorVersion;
}

/**
 * Gets the unique Product ID for this device (from the hardware ID).
 * Returns an empty string if the ID could not be read.
 */
export async function getProductId(): Promise<string> {
  try {
    return await invoke<string>("get_product_id");
  } catch (error) {
    console.error("Failed to get Product ID:", error);
    return "";
  }
}

/**
 * Verify an activation code against the web app. Requires a signed-in user
 * (Bearer JWT) — activation gates the Practice page, not the whole app.
 */
export async function verifyActivationCode(productId: string, code: string) {
  const appVersionInfo = await getAppVersion();
  return apiVerify(
    normalizeProductId(productId),
    normalizeCode(code),
    appVersionInfo.version,
    appVersionInfo.buildNumber,
    appVersionInfo.majorVersion,
  );
}

/**
 * Local activation gate. The server decides validity; this only mirrors the
 * stored state and enforces major-version/expiry locally for offline use.
 */
export async function checkActivationStatus(): Promise<boolean> {
  try {
    const state = await getActivationState();
    if (!state?.isActivated) return false;

    const appVersionInfo = await getAppVersion();
    if (
      state.majorVersion &&
      state.majorVersion < appVersionInfo.majorVersion
    ) {
      return false;
    }

    if (state.expiresAt && new Date(state.expiresAt).getTime() < Date.now()) {
      return false;
    }

    return true;
  } catch (error) {
    console.error("Failed to check activation status:", error);
    return false;
  }
}

/** Persist a verified activation in the local database. */
export async function storeActivation(
  productId: string,
  code: string,
  expiresAt?: string | null,
): Promise<boolean> {
  try {
    const appVersionInfo = await getAppVersion();
    await saveActivationState({
      id: 1,
      productId: normalizeProductId(productId),
      activationCode: code || null,
      activatedAt: new Date().toISOString(),
      isActivated: 1,
      expiresAt: expiresAt ?? null,
      appVersion: appVersionInfo.version,
      buildNumber: appVersionInfo.buildNumber,
      majorVersion: appVersionInfo.majorVersion,
    });
    return true;
  } catch (error) {
    console.error("Failed to store activation:", error);
    return false;
  }
}
