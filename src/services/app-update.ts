import { check, type Update } from '@tauri-apps/plugin-updater';
import { compareMajorVersions } from '@/helpers/version';

import type { AnnualEditionInfo } from '@/types/update';

type UpdateCheckResult = { status: 'none' } | { status: 'annual'; info: AnnualEditionInfo } | { status: 'ready'; update: Update; version: string };

export async function checkForAppUpdates(): Promise<UpdateCheckResult> {
  let update: Update | null;
  try {
    update = await check();
  } catch {
    return { status: 'none' };
  }
  if (!update) return { status: 'none' };

  const comparison = compareMajorVersions(update.currentVersion, update.version);
  if (!comparison) {
    await update.close();
    return { status: 'none' };
  }

  if (comparison.isNewAnnualEdition) {
    const info: AnnualEditionInfo = { isNewAnnualEdition: true, currentMajorVersion: comparison.currentMajorVersion, latestMajorVersion: comparison.latestMajorVersion, latestVersion: update.version };
    await update.close();
    return { status: 'annual', info };
  }

  return { status: 'ready', update, version: update.version };
}