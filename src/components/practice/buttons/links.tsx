"use client";

import { Link } from "@/libraries/next-compat";
import { useSubmitted } from "@/stores/practice";

export default function Links() {
  const submitted = useSubmitted();

  return (
    <>
      {submitted && (
        <div className="flex w-full justify-evenly gap-3">
          <Link
            href="/dashboard"
            className="rounded-2xl border border-border bg-card p-2 text-center text-sm text-foreground hover:bg-muted lg:w-28"
          >
            Dashboard
          </Link>
          <Link
            href="/analytics"
            className="rounded-2xl border border-border bg-card p-2 text-center text-sm text-foreground hover:bg-muted lg:w-30"
          >
            Analytics
          </Link>
        </div>
      )}
    </>
  );
}
