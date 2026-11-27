"use client";

import { NuqsAdapter } from "@/libraries/nuqs-mock";

export default function Table({ children }: { children: React.ReactNode }) {
  return <NuqsAdapter>{children}</NuqsAdapter>;
}
