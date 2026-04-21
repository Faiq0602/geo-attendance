"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn, getInitials } from "@/lib/utils";
import type { Profile } from "@/types";

type SidebarItem = {
  href: string;
  label: string;
};

function getItems(role: Profile["role"]): SidebarItem[] {
  if (role === "admin") {
    return [
      { href: "/admin", label: "Dashboard" },
      { href: "/admin/employees", label: "Employees" },
      { href: "/admin/reports", label: "Reports" },
      { href: "/admin/settings", label: "Settings" },
      { href: "/profile", label: "Profile" },
    ];
  }

  return [
    { href: "/", label: "Home" },
    { href: "/history", label: "History" },
    { href: "/profile", label: "Profile" },
  ];
}

export function Sidebar({ profile }: { profile: Profile }) {
  const pathname = usePathname();
  const items = getItems(profile.role);

  return (
    <aside className="hidden md:fixed md:inset-y-0 md:left-0 md:flex md:w-20 lg:w-60 md:flex-col md:border-r md:border-slate-200 md:bg-white/90 md:px-3 md:py-4 md:backdrop-blur">
      <div className="flex items-center gap-3 rounded-2xl bg-slate-50 px-3 py-3">
        <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-100 text-sm font-semibold text-indigo-700">
          {getInitials(profile.full_name)}
        </div>
        <div className="hidden lg:block">
          <p className="text-sm font-semibold text-slate-900">{profile.full_name}</p>
          <span className="inline-flex rounded-full bg-slate-200 px-2 py-0.5 text-xs font-medium capitalize text-slate-700">
            {profile.role}
          </span>
        </div>
      </div>

      <nav className="mt-6 flex flex-1 flex-col gap-2">
        {items.map((item) => {
          const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex min-h-[48px] items-center justify-center rounded-2xl px-3 text-sm font-medium transition lg:justify-start",
                active ? "bg-indigo-50 text-indigo-700" : "text-slate-600 hover:bg-slate-100",
              )}
            >
              <span className="hidden lg:inline">{item.label}</span>
              <span className="lg:hidden">{item.label.slice(0, 1)}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}
