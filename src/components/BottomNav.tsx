"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";
import type { UserRole } from "@/types";

type NavItem = {
  href: string;
  label: string;
  icon: (active: boolean) => JSX.Element;
};

function HomeIcon(active: boolean) {
  return (
    <svg viewBox="0 0 24 24" className={cn("h-5 w-5", active ? "text-indigo-600" : "text-slate-500")}>
      <path
        d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4.5v-6h-5v6H5a1 1 0 0 1-1-1v-9.5Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function UserIcon(active: boolean) {
  return (
    <svg viewBox="0 0 24 24" className={cn("h-5 w-5", active ? "text-indigo-600" : "text-slate-500")}>
      <path
        d="M12 12a4 4 0 1 0-4-4 4 4 0 0 0 4 4Zm-7 8a7 7 0 0 1 14 0"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function HistoryIcon(active: boolean) {
  return (
    <svg viewBox="0 0 24 24" className={cn("h-5 w-5", active ? "text-indigo-600" : "text-slate-500")}>
      <path
        d="M7 5.5h10A1.5 1.5 0 0 1 18.5 7v12A1.5 1.5 0 0 1 17 20.5H7A1.5 1.5 0 0 1 5.5 19V7A1.5 1.5 0 0 1 7 5.5Zm2-2h6m-3 5v4l3 2"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function GridIcon(active: boolean) {
  return (
    <svg viewBox="0 0 24 24" className={cn("h-5 w-5", active ? "text-indigo-600" : "text-slate-500")}>
      <path
        d="M4 4h6v6H4zm10 0h6v6h-6zM4 14h6v6H4zm10 0h6v6h-6z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}

function PeopleIcon(active: boolean) {
  return (
    <svg viewBox="0 0 24 24" className={cn("h-5 w-5", active ? "text-indigo-600" : "text-slate-500")}>
      <path
        d="M9 12a3 3 0 1 0-3-3 3 3 0 0 0 3 3Zm6 1a2.5 2.5 0 1 0-2.5-2.5A2.5 2.5 0 0 0 15 13Zm-6 7a5 5 0 0 1 10 0M3.5 20a5.5 5.5 0 0 1 4-5.28"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function ChartIcon(active: boolean) {
  return (
    <svg viewBox="0 0 24 24" className={cn("h-5 w-5", active ? "text-indigo-600" : "text-slate-500")}>
      <path
        d="M5 19V9m7 10V5m7 14v-7"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CogIcon(active: boolean) {
  return (
    <svg viewBox="0 0 24 24" className={cn("h-5 w-5", active ? "text-indigo-600" : "text-slate-500")}>
      <path
        d="m12 8.5 1.3-2.3 2.5.7.7 2.5 2.3 1.3-.9 2.4.9 2.4-2.3 1.3-.7 2.5-2.5.7L12 15.5l-1.3 2.3-2.5-.7-.7-2.5-2.3-1.3.9-2.4-.9-2.4 2.3-1.3.7-2.5 2.5-.7Z"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="12" r="2.5" fill="none" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

function getItems(role: UserRole): NavItem[] {
  if (role === "admin") {
    return [
      { href: "/admin", label: "Dashboard", icon: GridIcon },
      { href: "/admin/employees", label: "Employees", icon: PeopleIcon },
      { href: "/admin/reports", label: "Reports", icon: ChartIcon },
      { href: "/admin/settings", label: "Settings", icon: CogIcon },
      { href: "/profile", label: "Profile", icon: UserIcon },
    ];
  }

  return [
    { href: "/", label: "Home", icon: HomeIcon },
    { href: "/history", label: "History", icon: HistoryIcon },
    { href: "/profile", label: "Profile", icon: UserIcon },
  ];
}

export function BottomNav({ role }: { role: UserRole }) {
  const pathname = usePathname();
  const items = getItems(role);

  return (
    <nav className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden">
      <ul
        className="grid min-h-[68px]"
        style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
      >
        {items.map((item) => {
          const active = pathname === item.href || (item.href !== "/" && pathname.startsWith(item.href));

          return (
            <li key={item.href}>
              <Link
                href={item.href}
                className="flex min-h-[68px] flex-col items-center justify-center gap-1 px-2 py-3 text-xs font-medium"
              >
                {item.icon(active)}
                <span className={active ? "text-indigo-600" : "text-slate-500"}>{item.label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
