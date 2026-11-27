/**
 * Monotonic generation for local data. A sync run captures the generation at
 * start and aborts if it changes (sign-out, user switch, account delete).
 */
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
