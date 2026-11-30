import { invoke } from "@tauri-apps/api/core";
import { isActivationRecordActive } from "@/helpers/gate";
import { verifyActivationCode as apiVerify } from "@/libraries/web-api";
import {
  getStoredActivationRow,
  saveActivationState,
} from "@/services/local-data";

interface AppVersionInfo {
  version: string;
  majorVersion: number;
}

type ActivationRecord = NonNullable<
  Awaited<ReturnType<typeof getStoredActivationRow>>
>;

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

/** The ONLY version read. A failure propagates; every caller fails closed. */
async function getAppVersion(): Promise<AppVersionInfo> {
  return invoke<AppVersionInfo>("get_app_version");
}

/** The current edition year (major version). */
export async function getEditionYear(): Promise<number> {
  const { majorVersion } = await getAppVersion();
  return majorVersion;
}

export async function getProductId(): Promise<string> {
  try {
    return await invoke<string>("get_product_id");
  } catch (error) {
    console.error("Failed to get Product ID:", error);
    return "";
  }
}

/** Mirror mobile: expire the stored row, or create the first one. */
export async function getActivationState(): Promise<ActivationRecord> {
  const existing = await getStoredActivationRow();
  const version = await getAppVersion();

  if (existing?.productId) {
    if (
      existing.isActivated &&
      !isActivationRecordActive(existing, version.majorVersion)
    ) {
      const expired =
        Boolean(existing.expiresAt) &&
        Date.now() > new Date(existing.expiresAt as string).getTime();
      const effective: ActivationRecord = {
        ...existing,
        appVersion: version.version,
        buildNumber: null,
        isActivated: 0,
        ...(expired ? { activationCode: null } : {}),
      };
      await saveActivationState(effective);
      return effective;
    }
    return existing;
  }

  const record: ActivationRecord = {
    id: 1,
    productId: normalizeProductId(await getProductId()),
    activationCode: null,
    activatedAt: null,
    expiresAt: null,
    appVersion: version.version,
    buildNumber: null,
    majorVersion: version.majorVersion,
    isActivated: 0,
  };
  await saveActivationState(record);
  return record;
}

/** Verify against the web app; the server decides validity and edition. */
export async function verifyActivationCode(code: string) {
  const state = await getActivationState();
  const version = await getAppVersion();
  return apiVerify(
    normalizeProductId(state.productId),
    normalizeCode(code),
    version.version,
    version.majorVersion,
  );
}

/** The single reason a practice session can be blocked locally. */
export type PracticeGateReason = "inactive" | "expired" | "error" | "ok";

interface PracticeGateResult {
  allowed: boolean;
  reason: PracticeGateReason;
}

/** Canonical local gate. Mobile's `isActivationRecordActive` is the policy. */
export async function evaluatePracticeGate(): Promise<PracticeGateResult> {
  try {
    const version = await getAppVersion();
    const state = await getActivationState();
    if (!isActivationRecordActive(state, version.majorVersion)) {
      const expired =
        Boolean(state.expiresAt) &&
        Date.now() > new Date(state.expiresAt as string).getTime();
      return { allowed: false, reason: expired ? "expired" : "inactive" };
    }
    return { allowed: true, reason: "ok" };
  } catch {
    console.error("Failed to check activation status.");
    return { allowed: false, reason: "error" };
  }
}

/** Persist a verified activation in the local database (mobile parity). */
export async function storeActivation(
  productId: string,
  code: string,
  expiresAt?: string | null,
): Promise<boolean> {
  try {
    const version = await getAppVersion();
    await saveActivationState({
      id: 1,
      productId: normalizeProductId(productId),
      activationCode: code || null,
      activatedAt: new Date().toISOString(),
      expiresAt: expiresAt ?? null,
      appVersion: version.version,
      buildNumber: null,
      majorVersion: version.majorVersion,
      isActivated: 1,
    });
    return true;
  } catch {
    console.error("Failed to store activation.");
    return false;
  }
}
