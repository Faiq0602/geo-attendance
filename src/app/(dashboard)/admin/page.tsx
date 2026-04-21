"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminStatsCard } from "@/components/AdminStatsCard";
import { createClient } from "@/lib/supabase/client";
import {
  cn,
  formatDuration,
  formatLongDate,
  formatTime,
  getAvatarColor,
  getInitials,
  getStatusBadgeClass,
  getStoragePathFromSignedUrl,
} from "@/lib/utils";
import type { AttendanceLog, Profile } from "@/types";

type DashboardRow = {
  profile: Profile;
  log: AttendanceLog | null;
  status: "present" | "late" | "absent";
};

function getTodayDateString() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function sortRows(rows: DashboardRow[]) {
  const order = { late: 0, present: 1, absent: 2 };
  return [...rows].sort((a, b) => {
    const statusCompare = order[a.status] - order[b.status];
    if (statusCompare !== 0) {
      return statusCompare;
    }

    return a.profile.full_name.localeCompare(b.profile.full_name);
  });
}

function DashboardSkeleton() {
  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-28 animate-pulse rounded-2xl bg-white shadow-sm" />
        ))}
      </div>
      <div className="space-y-4 md:hidden">
        {Array.from({ length: 4 }).map((_, index) => (
          <div key={index} className="h-40 animate-pulse rounded-3xl bg-white shadow-sm" />
        ))}
      </div>
      <div className="hidden h-96 animate-pulse rounded-3xl bg-white shadow-sm md:block" />
    </div>
  );
}

export default function AdminDashboardPage() {
  const [rows, setRows] = useState<DashboardRow[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchData = useCallback(async () => {
    const supabase = createClient();
    const today = getTodayDateString();

    const [{ data: profiles, error: profilesError }, { data: logs, error: logsError }] = await Promise.all([
      supabase.from("profiles").select("*").eq("role", "employee").order("full_name", { ascending: true }),
      supabase.from("attendance_logs").select("*").eq("date", today),
    ]);

    if (profilesError || logsError) {
      setRows([]);
      setLoading(false);
      return;
    }

    const typedProfiles = (profiles ?? []) as unknown as Profile[];
    const typedLogs = (logs ?? []) as unknown as AttendanceLog[];
    const logsByUser = new Map(typedLogs.map((log) => [log.user_id, log]));
    const mergedRows = typedProfiles.map((profile) => {
      const log = logsByUser.get(profile.id) ?? null;
      return {
        profile,
        log,
        status: (log?.status ?? "absent") as DashboardRow["status"],
      };
    });

    setRows(sortRows(mergedRows));
    setLoading(false);
  }, []);

  useEffect(() => {
    void fetchData();
    const interval = window.setInterval(() => {
      void fetchData();
    }, 60000);

    return () => window.clearInterval(interval);
  }, [fetchData]);

  const stats = useMemo(() => {
    const totalEmployees = rows.length;
    const present = rows.filter((row) => row.status === "present").length;
    const late = rows.filter((row) => row.status === "late").length;
    const absent = totalEmployees - present - late;
    return { totalEmployees, present, late, absent };
  }, [rows]);

  const openPhoto = async (url: string) => {
    const path = getStoragePathFromSignedUrl(url);
    if (!path) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }

    const supabase = createClient();
    const { data } = await supabase.storage.from("attendance-photos").createSignedUrl(path, 60 * 60);
    if (data?.signedUrl) {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    }
  };

  if (loading) {
    return <DashboardSkeleton />;
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[28px] bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Today&apos;s Attendance</h1>
        <p className="mt-2 text-sm text-slate-500">{formatLongDate(new Date())}</p>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <AdminStatsCard label="Total Employees" value={stats.totalEmployees} color="indigo" />
        <AdminStatsCard label="Present" value={stats.present} color="green" />
        <AdminStatsCard label="Late" value={stats.late} color="amber" />
        <AdminStatsCard label="Absent" value={stats.absent} color="red" />
      </section>

      <div className="space-y-4 md:hidden">
        {rows.map((row) => (
          <article key={row.profile.id} className="rounded-[28px] bg-white p-5 shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div
                  className={cn(
                    "flex h-12 w-12 items-center justify-center rounded-2xl text-sm font-semibold",
                    getAvatarColor(row.profile.full_name),
                  )}
                >
                  {getInitials(row.profile.full_name)}
                </div>
                <div>
                  <p className="font-semibold text-slate-900">{row.profile.full_name}</p>
                  <p className="text-sm text-slate-500">{row.profile.email}</p>
                </div>
              </div>
              <span
                className={cn(
                  "inline-flex rounded-full px-3 py-1 text-xs font-medium capitalize",
                  getStatusBadgeClass(row.status),
                )}
              >
                {row.status}
              </span>
            </div>

            <div className="mt-4 grid gap-3 rounded-2xl bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-500">Check-In</span>
                <span className="text-sm font-semibold text-slate-900">{formatTime(row.log?.check_in_at)}</span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-500">Check-Out</span>
                <span className="text-sm font-semibold text-slate-900">
                  {row.log?.check_out_at ? formatTime(row.log.check_out_at) : "—"}
                </span>
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-slate-500">Hours</span>
                <span className="text-sm font-semibold text-slate-900">
                  {row.log?.check_in_at && row.log.check_out_at
                    ? formatDuration(row.log.check_in_at, row.log.check_out_at)
                    : "—"}
                </span>
              </div>
            </div>

            <div className="mt-4">
              {row.log?.check_in_photo_url ? (
                <button
                  type="button"
                  onClick={() => {
                    void openPhoto(row.log!.check_in_photo_url!);
                  }}
                  className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-slate-100"
                >
                  <img
                    src={row.log.check_in_photo_url}
                    alt={`${row.profile.full_name} check-in`}
                    className="h-full w-full object-cover"
                  />
                </button>
              ) : (
                <div className="h-10 w-10 rounded-xl bg-slate-200" />
              )}
            </div>
          </article>
        ))}
      </div>

      <div className="overflow-x-auto rounded-[28px] bg-white shadow-sm">
        <table className="hidden min-w-full text-left md:table">
          <thead className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-400">
            <tr>
              <th className="px-6 py-4">Employee</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Check-In</th>
              <th className="px-6 py-4">Check-Out</th>
              <th className="px-6 py-4">Hours</th>
              <th className="px-6 py-4">Photo</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.profile.id} className="border-b border-slate-100 last:border-b-0">
                <td className="px-6 py-4">
                  <div className="flex items-center gap-3">
                    <div
                      className={cn(
                        "flex h-11 w-11 items-center justify-center rounded-2xl text-sm font-semibold",
                        getAvatarColor(row.profile.full_name),
                      )}
                    >
                      {getInitials(row.profile.full_name)}
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{row.profile.full_name}</p>
                      <p className="text-sm text-slate-500">{row.profile.email}</p>
                    </div>
                  </div>
                </td>
                <td className="px-6 py-4">
                  <span
                    className={cn(
                      "inline-flex rounded-full px-3 py-1 text-xs font-medium capitalize",
                      getStatusBadgeClass(row.status),
                    )}
                  >
                    {row.status}
                  </span>
                </td>
                <td className="px-6 py-4 text-sm text-slate-700">{formatTime(row.log?.check_in_at)}</td>
                <td className="px-6 py-4 text-sm text-slate-700">
                  {row.log?.check_out_at ? (
                    formatTime(row.log.check_out_at)
                  ) : row.log?.check_in_at ? (
                    <span className="inline-flex rounded-full bg-sky-100 px-3 py-1 text-xs font-medium text-sky-700">
                      In progress
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
                <td className="px-6 py-4 text-sm text-slate-700">
                  {row.log?.check_in_at && row.log.check_out_at
                    ? formatDuration(row.log.check_in_at, row.log.check_out_at)
                    : "—"}
                </td>
                <td className="px-6 py-4">
                  {row.log?.check_in_photo_url ? (
                    <button
                      type="button"
                      onClick={() => {
                        void openPhoto(row.log!.check_in_photo_url!);
                      }}
                      className="flex h-10 w-10 items-center justify-center overflow-hidden rounded-xl bg-slate-100"
                    >
                      <img
                        src={row.log.check_in_photo_url}
                        alt={`${row.profile.full_name} check-in`}
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ) : (
                    <div className="h-10 w-10 rounded-xl bg-slate-200" />
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
