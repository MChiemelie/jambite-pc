import { ChartLine, History, LayoutDashboard, Trophy, type LucideIcon, User } from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import {
  Collapsible,
  CollapsibleTrigger,
} from "@/components/shadcn/collapsible";
import {
  SidebarGroup,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
} from "@/components/shadcn/sidebar";

type NavItem = {
  title: string;
  url: string;
  target?: "_self" | "_blank" | "_parent" | "_top";
  rel?: string;
  icon?: LucideIcon;
};

const navData: NavItem[] = [
  {
    title: "Dashboard",
    url: "/dashboard",
    icon: LayoutDashboard,
  },
  {
    title: "Analytics",
    url: "/analytics",
    icon: ChartLine,
  },
  {
    title: "History",
    url: "/history",
    icon: History,
  },
  {
    title: "Leaderboard",
    url: "/leaderboard",
    icon: Trophy,
  },
  {
    title: "Profile",
    url: "/profile",
    icon: User,
  },
];

export function NavMain() {
  const { pathname } = useLocation();

  return (
    <SidebarGroup>
      <SidebarMenu className="flex flex-col gap-4 py-10">
        {navData.map((item) => {
          const isActive = pathname === item.url;

          const buttonClasses = isActive
            ? "bg-tint text-on-tint transition-all duration-300"
            : "text-foreground transition-all duration-300";

          const iconClasses = isActive
            ? "text-on-tint group-hover/menu-item:text-sidebar-accent-foreground transition-all duration-300"
            : "text-foreground group-hover/menu-item:text-sidebar-accent-foreground transition-all duration-300";

          return (
            <Collapsible key={item.title} asChild>
              <SidebarMenuItem>
                <Link to={item.url} target={item.target} rel={item.rel}>
                  <CollapsibleTrigger asChild>
                    <SidebarMenuButton
                      tooltip={item.title}
                      className={`gap-4 rounded px-4 py-6 ${buttonClasses}`}
                    >
                      {item.icon && (
                        <item.icon className={`h-5 w-5 ${iconClasses}`} />
                      )}
                      <span className="font-medium">{item.title}</span>
                    </SidebarMenuButton>
                  </CollapsibleTrigger>
                </Link>
              </SidebarMenuItem>
            </Collapsible>
          );
        })}
      </SidebarMenu>
    </SidebarGroup>
  );
}
