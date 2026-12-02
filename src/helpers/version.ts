const MAJOR_PATTERN = /^(\d+)(?:\.|$)/;

export function getMajorVersion(version: string | null | undefined): number | null {
  if (!version) return null;
  const match = MAJOR_PATTERN.exec(version.trim());
  if (!match) return null;
  const major = Number.parseInt(match[1], 10);
  return Number.isSafeInteger(major) ? major : null;
}

export function compareMajorVersions(currentVersion: string, latestVersion: string): { currentMajorVersion: number; latestMajorVersion: number; isNewAnnualEdition: boolean } | null {
  const current = getMajorVersion(currentVersion);
  const latest = getMajorVersion(latestVersion);
  if (current === null || latest === null) return null;
  return { currentMajorVersion: current, latestMajorVersion: latest, isNewAnnualEdition: latest > current };
}