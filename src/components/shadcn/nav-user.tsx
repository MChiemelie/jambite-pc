"use client";

import { BadgeCheck, ChevronsUpDown, LogOut } from "lucide-react";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/shadcn/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/shadcn/dropdown-menu";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  useSidebar,
} from "@/components/shadcn/sidebar";
import { useUser } from "@/contexts";
import { getAvatarPreview } from "@/helpers/avatar";
import { Link } from "@/libraries/next-compat";
import { useAuthStore } from "@/stores/auth";

export function NavUser() {
  const { isMobile } = useSidebar();
  const { user, mutate } = useUser();

  const handleSignOut = async () => {
    console.log(
      "[auth] NavUser: sign-out button clicked — calling auth store logout",
    );
    try {
      // logout() calls signOutUser() (server session delete + local cleanup)
      // AND clears the Zustand store — which App.tsx reads for routing.
      // Calling signOutUser() directly bypasses the store, so App.tsx never
      // sees user:null and the UI stays stuck on the dashboard.
      await useAuthStore.getState().logout();
    } catch (error: any) {
      console.error("[auth] NavUser: logout failed —", error?.message || error);
    }
    // Invalidate SWR cache so any SWR-based consumers also reflect signed-out state
    await mutate();
    console.log(
      "[auth] NavUser: SWR cache invalidated — UI should redirect to sign-in",
    );
  };

  if (!user) return null;

  const { email } = user;

  return (
    <SidebarMenu>
      <SidebarMenuItem>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <SidebarMenuButton
              size="lg"
              className="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
            >
              <Avatar className="h-8 w-8 rounded-lg">
                <AvatarImage
                  src="/images/profile/default.png"
                  alt={`A profile image of ${user.fullname}`}
                />
                <AvatarFallback className="rounded-lg">JB</AvatarFallback>
              </Avatar>
              <div className="grid flex-1 text-left text-sm leading-tight">
                <span className="truncate font-semibold">{user.fullname}</span>
                <span className="truncate text-xs">{email}</span>
              </div>
              <ChevronsUpDown className="ml-auto size-4" />
            </SidebarMenuButton>
          </DropdownMenuTrigger>
          <DropdownMenuContent
            className="w-(--radix-dropdown-menu-trigger-width) min-w-56 rounded-lg"
            side={isMobile ? "bottom" : "right"}
            align="end"
            sideOffset={4}
          >
            <DropdownMenuLabel className="p-0 font-normal">
              <div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
                <Avatar className="h-8 w-8 rounded-lg">
                  <AvatarImage
                    src="/images/profile/default.png"
                    alt={`A profile image of ${user.fullname}`}
                  />
                  <AvatarFallback className="rounded-lg">JB</AvatarFallback>
                </Avatar>
                <div className="grid flex-1 text-left text-sm leading-tight">
                  <span className="truncate font-semibold">
                    {user.fullname}
                  </span>
                  <span className="truncate text-xs">{email}</span>
                </div>
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <Link href="/profile">
                <DropdownMenuItem>
                  <BadgeCheck />
                  Account
                </DropdownMenuItem>
              </Link>
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={handleSignOut}>
              <LogOut />
              Log out
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
