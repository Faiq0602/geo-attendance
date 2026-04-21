"use client";

import { useEffect } from "react";
import type { ReactNode } from "react";
import { usePathname, useRouter } from "next/navigation";
import { AuthProvider, useAuthContext } from "@/components/AuthProvider";
import { BottomNav } from "@/components/BottomNav";
import { InstallPrompt } from "@/components/InstallPrompt";
import { Sidebar } from "@/components/Sidebar";

function DashboardShell({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user, profile, loading } = useAuthContext();

  useEffect(() => {
    if (loading) {
      return;
    }

    if (!user) {
      router.replace("/login");
      return;
    }

    if (pathname.startsWith("/admin") && profile?.role !== "admin") {
      router.replace("/");
    }
  }, [loading, pathname, profile?.role, router, user]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <div className="flex flex-col items-center gap-4">
          <div className="h-12 w-12 animate-spin rounded-full border-4 border-indigo-100 border-t-indigo-600" />
          <p className="text-sm font-medium text-slate-500">Checking your session...</p>
        </div>
      </div>
    );
  }

  if (!user || !profile) {
    return null;
  }

  return (
    <div className="min-h-screen">
      <Sidebar profile={profile} />
      <div className="md:pl-20 lg:pl-60">
        <main className="mx-auto min-h-screen max-w-5xl px-4 pb-28 pt-6 sm:px-6 lg:px-8">{children}</main>
      </div>
      <InstallPrompt />
      <BottomNav role={profile.role} />
    </div>
  );
}

export default function DashboardLayout({ children }: { children: ReactNode }) {
  return (
    <AuthProvider>
      <DashboardShell>{children}</DashboardShell>
    </AuthProvider>
  );
}
