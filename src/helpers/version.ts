/**
 * Version policy for desktop updates.
 *
 * Versions are `YEAR.minor.patch`; the leading number is the annual edition.
 * A higher major is a new exam year: never auto-install it, show the
 * annual-edition modal instead. Unparseable versions fail closed.
 */

const MAJOR_PATTERN = /^(\d+)(?:\.|$)/;

/** Leading numeric component, or null when the input is not a version. */
export function getMajorVersion(
  version: string | null | undefined,
): number | null {
  if (!version) return null;
  const match = MAJOR_PATTERN.exec(version.trim());
  if (!match) return null;
  const major = Number.parseInt(match[1], 10);
  return Number.isSafeInteger(major) ? major : null;
}

/** Compares only the annual-edition component of two versions. */
export function compareMajorVersions(
  currentVersion: string,
  latestVersion: string,
): {
  currentMajorVersion: number;
  latestMajorVersion: number;
  isNewAnnualEdition: boolean;
} | null {
  const current = getMajorVersion(currentVersion);
  const latest = getMajorVersion(latestVersion);
  if (current === null || latest === null) return null;
  return {
    currentMajorVersion: current,
    latestMajorVersion: latest,
    isNewAnnualEdition: latest > current,
  };
}
