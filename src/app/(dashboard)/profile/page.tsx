"use client";

import { useRouter } from "next/navigation";
import toast from "react-hot-toast";
import { useProfile } from "@/hooks/useProfile";
import { createClient } from "@/lib/supabase/client";
import { formatMonthYear, getInitials } from "@/lib/utils";

export default function ProfilePage() {
  const router = useRouter();
  const { profile } = useProfile();

  const handleLogout = async () => {
    const supabase = createClient();
    const { error } = await supabase.auth.signOut();

    if (error) {
      toast.error("Could not log out right now.");
      return;
    }

    router.replace("/login");
  };

  if (!profile) {
    return (
      <div className="space-y-4">
        <div className="h-40 animate-pulse rounded-3xl bg-white" />
        <div className="h-20 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[28px] bg-white p-5 shadow-sm">
        <div className="flex items-center gap-4">
          <div className="flex h-16 w-16 items-center justify-center rounded-3xl bg-indigo-100 text-xl font-semibold text-indigo-700">
            {getInitials(profile.full_name)}
          </div>
          <div>
            <h1 className="text-2xl font-semibold text-slate-900">{profile.full_name}</h1>
            <p className="mt-1 text-sm text-slate-500">{profile.email}</p>
          </div>
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Role</p>
            <span className="mt-2 inline-flex rounded-full bg-slate-200 px-3 py-1 text-sm font-medium capitalize text-slate-700">
              {profile.role}
            </span>
          </div>
          <div className="rounded-2xl bg-slate-50 p-4">
            <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Member since</p>
            <p className="mt-2 text-lg font-semibold text-slate-900">{formatMonthYear(profile.created_at)}</p>
          </div>
        </div>
      </section>

      <button
        type="button"
        onClick={handleLogout}
        className="min-h-[48px] w-full rounded-2xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white"
      >
        Log Out
      </button>
    </div>
  );
}
