"use client";

import { useAccessState } from "@/hooks/use-access-state";

/** Mobile-parity copy; only rendered where mobile shows the banner. */
export default function OfflineBanner() {
  const { isOnline } = useAccessState();
  if (isOnline) return null;

  return (
    <div
      className="rounded-2xl px-4 py-3 text-sm text-muted-foreground"
      style={{ backgroundColor: "var(--color-muted-2)" }}
      role="status"
    >
      You're offline. Showing saved data.
    </div>
  );
}
