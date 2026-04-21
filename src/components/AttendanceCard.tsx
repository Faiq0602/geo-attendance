"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatDuration, formatElapsedFromNow, formatTime, getStatusBadgeClass } from "@/lib/utils";
import type { AttendanceLog } from "@/types";

type AttendanceCardProps = {
  todayLog: AttendanceLog | null;
  currentTime: string;
  actionLabel: "Check In" | "Check Out";
  actionDisabled: boolean;
  actionDisabledReason?: string;
  onAction: () => void;
};

export function AttendanceCard({
  todayLog,
  currentTime,
  actionLabel,
  actionDisabled,
  actionDisabledReason,
  onAction,
}: AttendanceCardProps) {
  const [isOnline, setIsOnline] = useState(true);
  const checkedIn = Boolean(todayLog?.check_in_at);
  const checkedOut = Boolean(todayLog?.check_out_at);
  const disabled = actionDisabled || !isOnline;
  const disabledReason = !isOnline
    ? "Internet connection is required to mark attendance"
    : actionDisabledReason;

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

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      {!isOnline ? (
        <div className="mb-4 rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm font-medium text-amber-700">
          ⚠️ You are offline. Internet connection is required to mark attendance.
        </div>
      ) : null}

      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Today&apos;s attendance</p>
          <p className="mt-1 text-sm text-slate-500">All timestamps are stored precisely and shown in local time.</p>
        </div>
        <span className="rounded-full bg-indigo-50 px-3 py-1 text-sm font-medium text-indigo-700">{currentTime}</span>
      </div>

      {!checkedIn ? (
        <div className="mt-5 space-y-4">
          <div>
            <p className="text-3xl font-semibold text-slate-900">{currentTime}</p>
            <p className="mt-1 text-sm text-slate-500">You have not checked in yet.</p>
          </div>
          <button
            type="button"
            onClick={onAction}
            disabled={disabled}
            title={disabledReason}
            className="min-h-[48px] w-full rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-500 disabled:bg-slate-300"
          >
            {actionLabel}
          </button>
        </div>
      ) : null}

      {checkedIn && !checkedOut ? (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Checked in</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{formatTime(todayLog?.check_in_at)}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Elapsed</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">
                {todayLog?.check_in_at ? formatElapsedFromNow(todayLog.check_in_at) : "--"}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onAction}
            disabled={disabled}
            title={disabledReason}
            className="min-h-[48px] w-full rounded-2xl bg-green-500 px-4 py-3 text-sm font-semibold text-white transition hover:bg-green-400 disabled:bg-slate-300"
          >
            {actionLabel}
          </button>
        </div>
      ) : null}

      {checkedIn && checkedOut ? (
        <div className="mt-5 space-y-4">
          <div className="grid gap-3 rounded-2xl bg-slate-50 p-4 sm:grid-cols-2">
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Check-in</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{formatTime(todayLog?.check_in_at)}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Check-out</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">{formatTime(todayLog?.check_out_at)}</p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Total hours worked</p>
              <p className="mt-1 text-xl font-semibold text-slate-900">
                {formatDuration(todayLog?.check_in_at, todayLog?.check_out_at)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium uppercase tracking-wide text-slate-400">Status</p>
              <span
                className={`mt-2 inline-flex rounded-full px-3 py-1 text-sm font-medium ${getStatusBadgeClass(
                  todayLog?.status ?? "present",
                )}`}
              >
                {todayLog?.status ?? "present"}
              </span>
            </div>
          </div>
          <Link href="/history" className="inline-flex text-sm font-semibold text-indigo-600 underline-offset-2 hover:underline">
            See full history
          </Link>
        </div>
      ) : null}
    </section>
  );
}
