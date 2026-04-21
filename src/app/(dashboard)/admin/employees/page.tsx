"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { createClient } from "@/lib/supabase/client";
import { cn, formatMonthYear, getAvatarColor, getInitials } from "@/lib/utils";
import type { Profile } from "@/types";

type EditState = {
  fullName: string;
  role: Profile["role"];
};

function EmployeesSkeleton() {
  return (
    <div className="space-y-5">
      <div className="h-24 animate-pulse rounded-3xl bg-white shadow-sm" />
      <div className="h-96 animate-pulse rounded-3xl bg-white shadow-sm" />
    </div>
  );
}

export default function AdminEmployeesPage() {
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [editState, setEditState] = useState<EditState>({ fullName: "", role: "employee" });
  const [saving, setSaving] = useState(false);

  const fetchProfiles = async () => {
    const supabase = createClient();
    const { data } = await supabase.from("profiles").select("*").order("created_at", { ascending: false });
    setProfiles(((data ?? []) as unknown as Profile[]));
    setLoading(false);
  };

  useEffect(() => {
    void fetchProfiles();
  }, []);

  const totalCount = profiles.length;
  const openModal = (profile: Profile) => {
    setSelectedProfile(profile);
    setEditState({ fullName: profile.full_name, role: profile.role });
  };

  const saveChanges = async () => {
    if (!selectedProfile) {
      return;
    }

    if (editState.fullName.trim().length < 2) {
      toast.error("Full name must be at least 2 characters.");
      return;
    }

    setSaving(true);
    const supabase = createClient();
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: editState.fullName.trim(),
        role: editState.role,
      } as never)
      .eq("id", selectedProfile.id);

    if (error) {
      toast.error(error.message);
      setSaving(false);
      return;
    }

    toast.success(`${editState.fullName.trim()}'s profile updated`);
    setSelectedProfile(null);
    setSaving(false);
    await fetchProfiles();
  };

  const rows = useMemo(() => [...profiles].sort((a, b) => a.full_name.localeCompare(b.full_name)), [profiles]);

  if (loading) {
    return <EmployeesSkeleton />;
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[28px] bg-white p-5 shadow-sm">
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-semibold text-slate-900">Employees</h1>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-sm font-medium text-slate-700">{totalCount}</span>
        </div>
      </section>

      <div className="overflow-x-auto rounded-[28px] bg-white shadow-sm">
        <table className="min-w-full text-left">
          <thead className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-6 py-4">Employee</th>
              <th className="px-6 py-4">Role</th>
              <th className="px-6 py-4">Joined</th>
              <th className="px-6 py-4">Action</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((profile) => (
              <tr key={profile.id} className="border-b border-slate-100 last:border-b-0">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "flex h-11 w-11 items-center justify-center rounded-2xl text-sm font-semibold",
                        getAvatarColor(profile.full_name),
                      )}
                    >
                      {getInitials(profile.full_name)}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{profile.full_name}</p>
                      <p className="text-sm text-slate-500">{profile.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={cn(
                      "inline-flex rounded-full px-3 py-1 text-xs font-medium",
                      profile.role === "admin" ? "bg-indigo-100 text-indigo-700" : "bg-slate-100 text-slate-700",
                    )}
                  >
                    {profile.role === "admin" ? "Admin" : "Employee"}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm text-slate-700">{formatMonthYear(profile.created_at)}</td>
                <td className="px-6 py-4">
                  <button
                    type="button"
                    onClick={() => openModal(profile)}
                    className="min-h-[44px] rounded-2xl border border-slate-200 px-4 text-sm font-medium text-slate-700"
                  >
                    Edit
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedProfile ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
          onClick={() => setSelectedProfile(null)}
        >
          <div
            className="w-full max-w-lg rounded-[28px] bg-white p-6 shadow-soft"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">Edit Employee</h2>
                <p className="mt-1 text-sm text-slate-500">Update profile details and role access.</p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-slate-500"
              >
                Close
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label htmlFor="fullName" className="text-sm font-medium text-slate-700">
                  Full Name
                </label>
                <input
                  id="fullName"
                  value={editState.fullName}
                  onChange={(event) => setEditState((current) => ({ ...current, fullName: event.target.value }))}
                  className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="role" className="text-sm font-medium text-slate-700">
                  Role
                </label>
                <select
                  id="role"
                  value={editState.role}
                  onChange={(event) =>
                    setEditState((current) => ({ ...current, role: event.target.value as Profile["role"] }))
                  }
                  className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
                >
                  <option value="employee">employee</option>
                  <option value="admin">admin</option>
                </select>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Email</p>
                <p className="mt-2 text-sm text-slate-900">{selectedProfile.email}</p>
              </div>

              <div className="rounded-2xl bg-slate-50 p-4">
                <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Joined Date</p>
                <p className="mt-2 text-sm text-slate-900">{formatMonthYear(selectedProfile.created_at)}</p>
              </div>
            </div>

            <div className="mt-6 flex gap-3">
              <button
                type="button"
                onClick={() => setSelectedProfile(null)}
                className="min-h-[48px] flex-1 rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  void saveChanges();
                }}
                disabled={saving}
                className="min-h-[48px] flex-1 rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:bg-slate-300"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
