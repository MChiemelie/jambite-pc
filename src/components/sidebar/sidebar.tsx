"use client";

import { useEffect } from "react";
import { AppSidebar } from "@/components/shadcn/app-sidebar";
import {
  SidebarInset,
  SidebarProvider,
  SidebarTrigger,
} from "@/components/shadcn/sidebar";
import { Theme } from "@/components/themes";
import { usePracticeActions } from "@/stores/practice";

export default function Sidebar({ children }: { children: React.ReactNode }) {
  const { reset } = usePracticeActions();

  useEffect(() => {
    reset();
  }, [reset]);

  return (
    <SidebarProvider>
      <AppSidebar />
      <SidebarInset>
        <header className="flex py-4 shrink-0 items-center gap-2 transition-[width,height] ease-linear group-has-data-[collapsible=icon]/sidebar-wrapper:h-12">
          <div className="flex w-full items-center justify-between gap-2 px-4">
            <SidebarTrigger className="flex" />
            <div className="flex-1" />
            <Theme />
          </div>
        </header>
        <div>{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}
