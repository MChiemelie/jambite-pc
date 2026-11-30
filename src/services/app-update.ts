import { check, type Update } from "@tauri-apps/plugin-updater";
import { compareMajorVersions } from "@/helpers/version";
import type { AnnualEditionInfo } from "@/types/update";

type UpdateCheckResult =
  | { status: "none" }
  | { status: "annual"; info: AnnualEditionInfo }
  | { status: "ready"; update: Update; version: string };

/**
 * The Tauri updater is the only source of version data. A higher major is a
 * new annual edition: release the update resource and let the caller show the
 * annual-edition modal instead of installing.
 */
export async function checkForAppUpdates(): Promise<UpdateCheckResult> {
  let update: Update | null;
  try {
    update = await check();
  } catch {
    return { status: "none" };
  }
  if (!update) return { status: "none" };

  const comparison = compareMajorVersions(
    update.currentVersion,
    update.version,
  );
  if (!comparison) {
    await update.close();
    return { status: "none" };
  }

  if (comparison.isNewAnnualEdition) {
    const info: AnnualEditionInfo = {
      isNewAnnualEdition: true,
      currentMajorVersion: comparison.currentMajorVersion,
      latestMajorVersion: comparison.latestMajorVersion,
      latestVersion: update.version,
    };
    await update.close();
    return { status: "annual", info };
  }

  return { status: "ready", update, version: update.version };
}
