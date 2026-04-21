"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { useProfile } from "@/hooks/useProfile";
import {
  cn,
  formatDuration,
  formatMonthYearLabel,
  formatShortAttendanceDate,
  formatTime,
  getStatusBadgeClass,
} from "@/lib/utils";
import type { AttendanceLog } from "@/types";

const PAGE_SIZE = 20;
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

type CachedHistoryPayload = {
  totalCount: number;
  records: AttendanceLog[];
};

function getMonthRange(year: number, month: number) {
  const start = new Date(year, month, 1);
  const end = new Date(year, month + 1, 0);
  const format = (value: Date) => {
    const y = value.getFullYear();
    const m = String(value.getMonth() + 1).padStart(2, "0");
    const d = String(value.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  };

  return {
    from: format(start),
    to: format(end),
  };
}

function getStoragePathFromSignedUrl(url: string) {
  try {
    const parsed = new URL(url);
    const marker = "/storage/v1/object/sign/attendance-photos/";
    const startIndex = parsed.pathname.indexOf(marker);

    if (startIndex === -1) {
      return null;
    }

    const encodedPath = parsed.pathname.slice(startIndex + marker.length);
    return decodeURIComponent(encodedPath);
  } catch {
    return null;
  }
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-[28px] bg-white px-6 py-14 text-center shadow-sm">
      <svg viewBox="0 0 120 120" className="h-24 w-24 text-indigo-300" fill="none">
        <rect x="22" y="28" width="76" height="64" rx="12" stroke="currentColor" strokeWidth="4" />
        <path d="M38 18v20M82 18v20M22 48h76" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
        <circle cx="48" cy="68" r="5" fill="currentColor" />
        <circle cx="72" cy="68" r="5" fill="currentColor" />
      </svg>
      <h2 className="mt-5 text-xl font-semibold text-slate-900">No attendance records for this month</h2>
      <p className="mt-2 max-w-sm text-sm text-slate-500">
        Once you start checking in and out, your monthly attendance history will appear here.
      </p>
    </div>
  );
}

function SkeletonCards() {
  return (
    <div className="space-y-4 md:hidden">
      {Array.from({ length: 4 }).map((_, index) => (
        <div key={index} className="animate-pulse rounded-3xl bg-white p-5 shadow-sm">
          <div className="h-5 w-40 rounded bg-slate-200" />
          <div className="mt-4 h-4 w-full rounded bg-slate-200" />
          <div className="mt-2 h-4 w-5/6 rounded bg-slate-200" />
          <div className="mt-5 h-10 w-full rounded-2xl bg-slate-200" />
        </div>
      ))}
    </div>
  );
}

function SkeletonTable() {
  return (
    <div className="hidden animate-pulse overflow-hidden rounded-[28px] bg-white shadow-sm md:block">
      <div className="grid grid-cols-6 gap-4 border-b border-slate-100 px-6 py-4">
        {Array.from({ length: 6 }).map((_, index) => (
          <div key={index} className="h-4 rounded bg-slate-200" />
        ))}
      </div>
      {Array.from({ length: 6 }).map((_, rowIndex) => (
        <div key={rowIndex} className="grid grid-cols-6 gap-4 px-6 py-4">
          {Array.from({ length: 6 }).map((_, colIndex) => (
            <div key={colIndex} className="h-4 rounded bg-slate-200" />
          ))}
        </div>
      ))}
    </div>
  );
}

export default function HistoryPage() {
  const { profile } = useProfile();
  const today = new Date();
  const [month, setMonth] = useState(today.getMonth());
  const [year, setYear] = useState(today.getFullYear());
  const [page, setPage] = useState(1);
  const [records, setRecords] = useState<AttendanceLog[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [isOnline, setIsOnline] = useState(true);
  const [openingPhotoId, setOpeningPhotoId] = useState<string | null>(null);

  const years = [today.getFullYear(), today.getFullYear() - 1];

  useEffect(() => {
    if (typeof window === "undefined") {
      return;
    }

    const syncOnline = () => setIsOnline(window.navigator.onLine);
    syncOnline();
    window.addEventListener("online", syncOnline);
    window.addEventListener("offline", syncOnline);

    return () => {
      window.removeEventListener("online", syncOnline);
      window.removeEventListener("offline", syncOnline);
    };
  }, []);

  useEffect(() => {
    setPage(1);
  }, [month, year]);

  useEffect(() => {
    if (!profile) {
      return;
    }

    const cacheKey = `attendance-history:${profile.id}:${year}-${month + 1}:page-${page}`;
    const loadHistory = async () => {
      setLoading(true);

      if (typeof window !== "undefined" && !window.navigator.onLine) {
        const raw = window.localStorage.getItem(cacheKey);

        if (raw) {
          const parsed = JSON.parse(raw) as CachedHistoryPayload;
          setRecords(parsed.records);
          setTotalCount(parsed.totalCount);
        } else {
          setRecords([]);
          setTotalCount(0);
        }

        setLoading(false);
        return;
      }

      const supabase = createClient();
      const { from, to } = getMonthRange(year, month);
      const start = (page - 1) * PAGE_SIZE;
      const end = start + PAGE_SIZE - 1;

      const { data, error, count } = await supabase
        .from("attendance_logs")
        .select("*", { count: "exact" })
        .eq("user_id", profile.id)
        .gte("date", from)
        .lte("date", to)
        .order("date", { ascending: false })
        .range(start, end);

      if (error) {
        setRecords([]);
        setTotalCount(0);
        setLoading(false);
        return;
      }

      const nextRecords = data ?? [];
      const nextCount = count ?? 0;

      setRecords(nextRecords);
      setTotalCount(nextCount);

      if (typeof window !== "undefined") {
        const payload: CachedHistoryPayload = {
          records: nextRecords,
          totalCount: nextCount,
        };
        window.localStorage.setItem(cacheKey, JSON.stringify(payload));
      }

      setLoading(false);
    };

    void loadHistory();
  }, [month, page, profile, year]);

  const summary = useMemo(() => {
    return records.reduce(
      (acc, record) => {
        if (record.status === "late") {
          acc.late += 1;
        } else if (record.status === "absent") {
          acc.absent += 1;
        } else {
          acc.present += 1;
        }

        return acc;
      },
      { present: 0, late: 0, absent: 0 },
    );
  }, [records]);

  const showingFrom = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const showingTo = Math.min(page * PAGE_SIZE, totalCount);
  const canGoPrevious = page > 1;
  const canGoNext = page * PAGE_SIZE < totalCount;

  const openPhoto = async (recordId: string, photoUrl: string) => {
    const path = getStoragePathFromSignedUrl(photoUrl);

    if (!path) {
      window.open(photoUrl, "_blank", "noopener,noreferrer");
      return;
    }

    setOpeningPhotoId(recordId);
    const supabase = createClient();
    const { data } = await supabase.storage.from("attendance-photos").createSignedUrl(path, 60 * 60);
    setOpeningPhotoId(null);

    if (data?.signedUrl) {
      window.open(data.signedUrl, "_blank", "noopener,noreferrer");
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-[28px] bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">My Attendance History</h1>

        {isOnline ? null : (
          <span className="mt-4 inline-flex rounded-full bg-amber-100 px-3 py-1 text-sm font-medium text-amber-700">
            Viewing cached data — connect to see latest records
          </span>
        )}

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="month" className="text-sm font-medium text-slate-700">
              Month
            </label>
            <select
              id="month"
              value={month}
              onChange={(event) => setMonth(Number(event.target.value))}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500"
            >
              {MONTHS.map((name, index) => (
                <option key={name} value={index}>
                  {name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="year" className="text-sm font-medium text-slate-700">
              Year
            </label>
            <select
              id="year"
              value={year}
              onChange={(event) => setYear(Number(event.target.value))}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 bg-white px-4 text-sm text-slate-900 outline-none transition focus:border-indigo-500"
            >
              {years.map((yearOption) => (
                <option key={yearOption} value={yearOption}>
                  {yearOption}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="mt-5 rounded-2xl bg-slate-50 px-4 py-3 text-sm font-medium text-slate-700">
          {formatMonthYearLabel(month, year)} — ✅ Present: {summary.present} ⚠️ Late: {summary.late} ❌ Absent:{" "}
          {summary.absent}
        </div>
      </section>

      {loading ? (
        <>
          <SkeletonCards />
          <SkeletonTable />
        </>
      ) : records.length === 0 ? (
        <EmptyState />
      ) : (
        <>
          <div className="space-y-4 md:hidden">
            {records.map((record) => (
              <article key={record.id} className="rounded-[28px] bg-white p-5 shadow-sm">
                <div className="flex items-start justify-between gap-3">
                  <h2 className="text-base font-semibold text-slate-900">{formatShortAttendanceDate(record.date)}</h2>
                  <span
                    className={cn(
                      "inline-flex rounded-full px-3 py-1 text-xs font-medium capitalize",
                      getStatusBadgeClass(record.status ?? "present"),
                    )}
                  >
                    {record.status ?? "present"}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 rounded-2xl bg-slate-50 p-4">
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-slate-500">Check-In</span>
                    <span className="text-sm font-semibold text-slate-900">{formatTime(record.check_in_at)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-slate-500">Check-Out</span>
                    <span className="text-sm font-semibold text-slate-900">{formatTime(record.check_out_at)}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4">
                    <span className="text-sm text-slate-500">Hours</span>
                    <span className="text-sm font-semibold text-slate-900">
                      {record.check_out_at ? formatDuration(record.check_in_at, record.check_out_at) : "In progress"}
                    </span>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-3">
                  {record.check_in_photo_url ? (
                    <button
                      type="button"
                      onClick={() => {
                        void openPhoto(record.id, record.check_in_photo_url!);
                      }}
                      disabled={openingPhotoId === record.id}
                      className="min-h-[44px] rounded-2xl border border-slate-200 px-4 text-sm font-medium text-slate-700 disabled:opacity-60"
                    >
                      Check-In Photo
                    </button>
                  ) : null}
                  {record.check_out_photo_url ? (
                    <button
                      type="button"
                      onClick={() => {
                        void openPhoto(`${record.id}-out`, record.check_out_photo_url!);
                      }}
                      disabled={openingPhotoId === `${record.id}-out`}
                      className="min-h-[44px] rounded-2xl border border-slate-200 px-4 text-sm font-medium text-slate-700 disabled:opacity-60"
                    >
                      Check-Out Photo
                    </button>
                  ) : null}
                </div>
              </article>
            ))}
          </div>

          <div className="hidden overflow-hidden rounded-[28px] bg-white shadow-sm md:block">
            <div className="grid grid-cols-[1.4fr_1fr_1fr_1fr_0.9fr_1.3fr] gap-4 border-b border-slate-100 px-6 py-4 text-xs font-semibold uppercase tracking-wide text-slate-400">
              <span>Date</span>
              <span>Check-In</span>
              <span>Check-Out</span>
              <span>Hours</span>
              <span>Status</span>
              <span>Photos</span>
            </div>
            {records.map((record) => (
              <div
                key={record.id}
                className="grid grid-cols-[1.4fr_1fr_1fr_1fr_0.9fr_1.3fr] gap-4 border-b border-slate-100 px-6 py-4 text-sm last:border-b-0"
              >
                <span className="font-medium text-slate-900">{formatShortAttendanceDate(record.date)}</span>
                <span className="text-slate-700">{formatTime(record.check_in_at)}</span>
                <span className="text-slate-700">{formatTime(record.check_out_at)}</span>
                <span className="text-slate-700">
                  {record.check_out_at ? formatDuration(record.check_in_at, record.check_out_at) : "In progress"}
                </span>
                <span>
                  <span
                    className={cn(
                      "inline-flex rounded-full px-3 py-1 text-xs font-medium capitalize",
                      getStatusBadgeClass(record.status ?? "present"),
                    )}
                  >
                    {record.status ?? "present"}
                  </span>
                </span>
                <div className="flex flex-wrap gap-2">
                  {record.check_in_photo_url ? (
                    <button
                      type="button"
                      onClick={() => {
                        void openPhoto(record.id, record.check_in_photo_url!);
                      }}
                      disabled={openingPhotoId === record.id}
                      className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 disabled:opacity-60"
                    >
                      Check-In Photo
                    </button>
                  ) : null}
                  {record.check_out_photo_url ? (
                    <button
                      type="button"
                      onClick={() => {
                        void openPhoto(`${record.id}-out`, record.check_out_photo_url!);
                      }}
                      disabled={openingPhotoId === `${record.id}-out`}
                      className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-xs font-medium text-slate-700 disabled:opacity-60"
                    >
                      Check-Out Photo
                    </button>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      <div className="flex flex-col gap-3 rounded-2xl bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-slate-500">
          Showing {showingFrom}–{showingTo} of {totalCount} records
        </p>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={() => setPage((current) => Math.max(1, current - 1))}
            disabled={!canGoPrevious}
            className="min-h-[44px] rounded-2xl border border-slate-200 px-4 text-sm font-medium text-slate-700 disabled:opacity-50"
          >
            ← Previous
          </button>
          <button
            type="button"
            onClick={() => setPage((current) => current + 1)}
            disabled={!canGoNext}
            className="min-h-[44px] rounded-2xl border border-slate-200 px-4 text-sm font-medium text-slate-700 disabled:opacity-50"
          >
            Next →
          </button>
        </div>
      </div>
    </div>
  );
}
