"use client";

import { Hydration, Table, Theme } from "@/providers";

export default function Providers({ children }: { children: React.ReactNode }) {
  return (
    <Theme>
      <Hydration>
        <Table>{children}</Table>
      </Hydration>
    </Theme>
  );
}
