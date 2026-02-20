"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import {
  LayoutDashboard,
  TrendingUp,
  Users,
  Calendar,
  Megaphone,
  Star,
  Plug,
  Zap,
  Settings,
  Briefcase,
  Dumbbell,
  ChevronRight,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";

const NAV_ITEMS = [
  {
    title: "Overview",
    items: [
      { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
    ],
  },
  {
    title: "Analytics",
    items: [
      { title: "Revenue", href: "/revenue", icon: TrendingUp },
      { title: "Retention", href: "/retention", icon: Users },
      { title: "Attendance", href: "/attendance", icon: Calendar },
    ],
  },
  {
    title: "Growth",
    items: [
      { title: "Marketing", href: "/marketing", icon: Megaphone },
      { title: "Reviews", href: "/reviews", icon: Star },
    ],
  },
  {
    title: "Operations",
    items: [
      { title: "Integrations", href: "/integrations", icon: Plug },
      { title: "Automations", href: "/automations", icon: Zap },
      { title: "Jobs", href: "/jobs", icon: Briefcase },
      { title: "Settings", href: "/settings", icon: Settings },
    ],
  },
];

interface SidebarProps {
  workspaceName?: string;
  atRiskCount?: number;
}

export function Sidebar({ workspaceName, atRiskCount = 0 }: SidebarProps) {
  const pathname = usePathname();

  return (
    <div className="flex h-full w-[240px] flex-col border-r bg-white">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 border-b px-4">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-violet-600">
          <Dumbbell className="h-4 w-4 text-white" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-bold text-gray-900 truncate">
            {workspaceName || "Gym Revenue OS"}
          </div>
          <div className="text-xs text-gray-400">Revenue Operations</div>
        </div>
      </div>

      {/* Navigation */}
      <nav className="flex-1 overflow-y-auto py-4 scrollbar-hide">
        {NAV_ITEMS.map((section) => (
          <div key={section.title} className="mb-4">
            <div className="px-4 pb-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
              {section.title}
            </div>
            {section.items.map((item) => {
              const isActive = pathname === item.href;
              const showBadge = item.href === "/retention" && atRiskCount > 0;

              return (
                <Link key={item.href} href={item.href}>
                  <div
                    className={cn(
                      "relative mx-2 mb-0.5 flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors",
                      isActive
                        ? "bg-violet-50 text-violet-700 font-medium"
                        : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"
                    )}
                  >
                    {isActive && (
                      <motion.div
                        layoutId="active-nav"
                        className="absolute inset-0 rounded-md bg-violet-50"
                        initial={false}
                        transition={{ type: "spring", bounce: 0.2, duration: 0.4 }}
                      />
                    )}
                    <item.icon
                      className={cn(
                        "relative z-10 h-4 w-4 flex-shrink-0",
                        isActive ? "text-violet-600" : "text-gray-400"
                      )}
                    />
                    <span className="relative z-10 flex-1">{item.title}</span>
                    {showBadge && (
                      <Badge
                        className="relative z-10 h-5 min-w-[20px] px-1 text-[10px] bg-red-100 text-red-700 border-red-200"
                        variant="outline"
                      >
                        {atRiskCount}
                      </Badge>
                    )}
                    {isActive && (
                      <ChevronRight className="relative z-10 h-3 w-3 text-violet-400" />
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Bottom */}
      <div className="border-t p-4">
        <div className="rounded-lg bg-gradient-to-r from-violet-50 to-indigo-50 p-3">
          <div className="text-xs font-medium text-violet-900">Revenue Intelligence</div>
          <div className="mt-0.5 text-xs text-violet-600">
            AI-powered insights active
          </div>
          <div className="mt-2 flex items-center gap-1">
            <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            <span className="text-[10px] text-emerald-700">All systems operational</span>
          </div>
        </div>
      </div>
    </div>
  );
}
