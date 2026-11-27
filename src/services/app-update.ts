import { invoke } from "@tauri-apps/api/core";
import type { AnnualEditionInfo } from "@/components/jambite";
import { APP_URL } from "@/libraries/config";

const VERSION_API_URL = `${APP_URL}/api/version`;

function getMajorVersion(version: string): number {
  const parts = version.split(".");
  return Number.parseInt(parts[0], 10) || 1;
}

function isVersionHigher(latest: string, current: string): boolean {
  const parseParts = (v: string) =>
    v.split(".").map((p) => Number.parseInt(p, 10) || 0);
  const [lMaj = 0, lMin = 0, lPatch = 0] = parseParts(latest);
  const [cMaj = 0, cMin = 0, cPatch = 0] = parseParts(current);

  if (lMaj > cMaj) return true;
  if (lMaj < cMaj) return false;
  if (lMin > cMin) return true;
  if (lMin < cMin) return false;
  return lPatch > cPatch;
}

export async function checkForAppUpdates(): Promise<AnnualEditionInfo | null> {
  let currentVersion = "1.0.0";
  try {
    const versionInfo = await invoke<{ version: string }>("get_app_version");
    currentVersion = versionInfo.version;
  } catch {
    // fallback
  }

  const currentMajorVersion = getMajorVersion(currentVersion);

  try {
    const response = await fetch(VERSION_API_URL, {
      method: "GET",
      headers: { Accept: "application/json" },
    });

    if (!response.ok) {
      return null;
    }

    const data = await response.json();
    const latestVersion = String(
      data.latestVersion || data.version || currentVersion,
    );
    const latestMajorVersion = getMajorVersion(latestVersion);
    const _releaseNotes = data.releaseNotes || data.changelog || "";

    const _hasUpdate = isVersionHigher(latestVersion, currentVersion);
    const isNewAnnualEdition = latestMajorVersion > currentMajorVersion;

    return {
      isNewAnnualEdition,
      currentMajorVersion,
      latestMajorVersion,
      latestVersion,
    };
  } catch {
    // Fail silently when offline
    return null;
  }
}
