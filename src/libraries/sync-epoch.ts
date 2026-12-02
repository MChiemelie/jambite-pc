let epoch = 0;

export function syncEpoch(): number {
  return epoch;
}

export function bumpSyncEpoch(): number {
  epoch += 1;
  return epoch;
}

export function isSyncEpochCurrent(value: number): boolean {
  return value === epoch;
}