export function isActivationRecordActive(record: { isActivated: number | boolean; majorVersion?: number | null; expiresAt?: string | null } | null | undefined, majorVersion: number, now: number = Date.now()): boolean {
  if (!record?.isActivated) return false;
  if (record.majorVersion && record.majorVersion < majorVersion) return false;
  if (record.expiresAt && now > new Date(record.expiresAt).getTime()) {
    return false;
  }
  return true;
}