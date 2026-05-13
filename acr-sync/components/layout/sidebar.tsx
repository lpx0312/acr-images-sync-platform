"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import {
  ArrowLeftRight,
  Container,
  GitBranch,
  Settings,
  Users,
} from "lucide-react";

const navItems = [
  {
    title: "镜像同步",
    href: "/sync",
    icon: ArrowLeftRight,
  },
  {
    title: "镜像列表",
    href: "/images",
    icon: Container,
  },
  {
    title: "GitHub Actions",
    href: "/github",
    icon: GitBranch,
  },
  {
    title: "系统配置",
    href: "/config",
    icon: Settings,
  },
  {
    title: "用户管理",
    href: "/users",
    icon: Users,
  },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <div className="flex h-full w-64 flex-col border-r border-border bg-card">
      {/* Logo */}
      <div className="flex h-16 items-center gap-2 border-b border-border px-6">
        <Container className="h-6 w-6 text-green-500" />
        <span className="text-lg font-semibold">ACR Sync</span>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 p-4">
        {navItems.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(item.href + "/");
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                isActive
                  ? "bg-accent text-accent-foreground"
                  : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"
              )}
            >
              <item.icon className="h-5 w-5" />
              {item.title}
            </Link>
          );
        })}
      </nav>

      {/* Footer */}
      <div className="border-t border-border p-4">
        <p className="text-xs text-muted-foreground">
          ACR Images Sync Platform
        </p>
      </div>
    </div>
  );
}
