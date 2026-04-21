"use client";

import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import {
  cn,
  formatDuration,
  formatLocalDateTimeForCsv,
  formatReportDate,
  formatTime,
  getStatusBadgeClass,
} from "@/lib/utils";
import type { AttendanceLog, Profile } from "@/types";

const PAGE_SIZE = 25;

type FilterState = {
  startDate: string;
  endDate: string;
  employeeId: string;
};

type ReportRow = {
  log: AttendanceLog;
  profile: Profile | null;
};

function getDefaultFilters(): FilterState {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");

  return {
    startDate: `${year}-${month}-01`,
    endDate: `${year}-${month}-${day}`,
    employeeId: "all",
  };
}

function truncateNotes(value: string | null) {
  if (!value) {
    return "—";
  }

  return value.length > 40 ? `${value.slice(0, 40)}...` : value;
}

function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center rounded-[28px] bg-white px-6 py-14 text-center shadow-sm">
      <svg viewBox="0 0 120 120" className="h-24 w-24 text-indigo-300" fill="none">
        <rect x="24" y="30" width="72" height="60" rx="12" stroke="currentColor" strokeWidth="4" />
        <path d="M38 46h44M38 62h30M38 78h18" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
      </svg>
      <h2 className="mt-5 text-xl font-semibold text-slate-900">No records found for the selected filters</h2>
    </div>
  );
}

export default function AdminReportsPage() {
  const [employees, setEmployees] = useState<Profile[]>([]);
  const [employeesLoaded, setEmployeesLoaded] = useState(false);
  const [filters, setFilters] = useState<FilterState>(getDefaultFilters());
  const [appliedFilters, setAppliedFilters] = useState<FilterState>(getDefaultFilters());
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);

  useEffect(() => {
    const loadEmployees = async () => {
      const supabase = createClient();
      const { data } = await supabase.from("profiles").select("*").eq("role", "employee").order("full_name");
      setEmployees(((data ?? []) as unknown as Profile[]));
      setEmployeesLoaded(true);
    };

    void loadEmployees();
  }, []);

  useEffect(() => {
    const loadReports = async () => {
      setLoading(true);
      const supabase = createClient();
      let query = supabase
        .from("attendance_logs")
        .select("*", { count: "exact" })
        .gte("date", appliedFilters.startDate)
        .lte("date", appliedFilters.endDate)
        .order("date", { ascending: false })
        .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);

      if (appliedFilters.employeeId !== "all") {
        query = query.eq("user_id", appliedFilters.employeeId);
      }

      const { data, count } = await query;
      const typedLogs = (data ?? []) as unknown as AttendanceLog[];
      const mappedRows = typedLogs.map((log) => ({
        log,
        profile: employees.find((employee) => employee.id === log.user_id) ?? null,
      }));

      setRows(mappedRows);
      setTotalCount(count ?? 0);
      setLoading(false);
    };

    if (employeesLoaded) {
      void loadReports();
    }
  }, [appliedFilters, employees, employeesLoaded, page]);

  const summary = useMemo(() => {
    return rows.reduce(
      (acc, row) => {
        if (row.log.status === "late") {
          acc.late += 1;
        } else if (row.log.status === "absent") {
          acc.absent += 1;
        } else {
          acc.present += 1;
        }
        return acc;
      },
      { present: 0, late: 0, absent: 0 },
    );
  }, [rows]);

  const exportCsv = async () => {
    const supabase = createClient();
    let query = supabase
      .from("attendance_logs")
      .select("*")
      .gte("date", appliedFilters.startDate)
      .lte("date", appliedFilters.endDate)
      .order("date", { ascending: false });

    if (appliedFilters.employeeId !== "all") {
      query = query.eq("user_id", appliedFilters.employeeId);
    }

    const { data } = await query;
    const typedLogs = (data ?? []) as unknown as AttendanceLog[];
    const allRows = typedLogs.map((log) => ({
      log,
      profile: employees.find((employee) => employee.id === log.user_id) ?? null,
    }));

    const header = [
      "Employee Name",
      "Email",
      "Date",
      "Check-In Time",
      "Check-Out Time",
      "Hours Worked",
      "Status",
      "Notes",
    ];

    const csvRows = allRows.map((row) =>
      [
        row.profile?.full_name ?? "",
        row.profile?.email ?? "",
        row.log.date,
        formatLocalDateTimeForCsv(row.log.check_in_at),
        formatLocalDateTimeForCsv(row.log.check_out_at),
        row.log.check_in_at && row.log.check_out_at
          ? formatDuration(row.log.check_in_at, row.log.check_out_at)
          : "",
        row.log.status ?? "",
        row.log.notes ?? "",
      ]
        .map((value) => `"${String(value).replaceAll('"', '""')}"`)
        .join(","),
    );

    const csvContent = [header.join(","), ...csvRows].join("\n");
    const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `attendance_${appliedFilters.startDate}_to_${appliedFilters.endDate}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  const showingFrom = totalCount === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const showingTo = Math.min(page * PAGE_SIZE, totalCount);

  return (
    <div className="space-y-5">
      <section className="rounded-[28px] bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Attendance Reports</h1>
      </section>

      <section className="rounded-[28px] bg-white p-5 shadow-sm md:sticky md:top-6">
        <div className="grid gap-4 xl:grid-cols-[1fr_1fr_1fr_auto_auto] xl:items-end">
          <div>
            <label htmlFor="startDate" className="text-sm font-medium text-slate-700">
              Start Date
            </label>
            <input
              id="startDate"
              type="date"
              value={filters.startDate}
              onChange={(event) => setFilters((current) => ({ ...current, startDate: event.target.value }))}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="endDate" className="text-sm font-medium text-slate-700">
              End Date
            </label>
            <input
              id="endDate"
              type="date"
              value={filters.endDate}
              onChange={(event) => setFilters((current) => ({ ...current, endDate: event.target.value }))}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
            />
          </div>
          <div>
            <label htmlFor="employeeId" className="text-sm font-medium text-slate-700">
              Employee
            </label>
            <select
              id="employeeId"
              value={filters.employeeId}
              onChange={(event) => setFilters((current) => ({ ...current, employeeId: event.target.value }))}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
            >
              <option value="all">All Employees</option>
              {employees.map((employee) => (
                <option key={employee.id} value={employee.id}>
                  {employee.full_name}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => {
              setAppliedFilters(filters);
              setPage(1);
            }}
            className="min-h-[48px] rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white"
          >
            Apply Filters
          </button>
          <button
            type="button"
            onClick={() => {
              const defaults = getDefaultFilters();
              setFilters(defaults);
              setAppliedFilters(defaults);
              setPage(1);
            }}
            className="min-h-[48px] rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
          >
            Reset
          </button>
        </div>
      </section>

      <section className="space-y-4 rounded-[28px] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <p className="text-sm font-medium text-slate-700">
            Showing {totalCount} records — Present: {summary.present} | Late: {summary.late} | Absent: {summary.absent}
          </p>
          <button
            type="button"
            onClick={() => {
              void exportCsv();
            }}
            className="min-h-[48px] rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
          >
            ⬇ Export CSV
          </button>
        </div>

        {loading ? (
          <div className="h-96 animate-pulse rounded-3xl bg-slate-50" />
        ) : rows.length === 0 ? (
          <EmptyState />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full text-left">
              <thead className="border-b border-slate-100 text-xs font-semibold uppercase tracking-wide text-slate-400">
                <tr>
                  <th className="px-4 py-4">Employee Name</th>
                  <th className="px-4 py-4">Date</th>
                  <th className="px-4 py-4">Check-In</th>
                  <th className="px-4 py-4">Check-Out</th>
                  <th className="px-4 py-4">Hours</th>
                  <th className="px-4 py-4">Status</th>
                  <th className="px-4 py-4">Notes</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.log.id} className="border-b border-slate-100 last:border-b-0">
                    <td className="px-4 py-4">
                      <div>
                        <p className="font-medium text-slate-900">{row.profile?.full_name ?? "Unknown employee"}</p>
                        <p className="text-sm text-slate-500">{row.profile?.email ?? "—"}</p>
                      </div>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700">{formatReportDate(row.log.date)}</td>
                    <td className="px-4 py-4 text-sm text-slate-700">{formatTime(row.log.check_in_at)}</td>
                    <td className="px-4 py-4 text-sm text-slate-700">{formatTime(row.log.check_out_at)}</td>
                    <td className="px-4 py-4 text-sm text-slate-700">
                      {row.log.check_in_at && row.log.check_out_at
                        ? formatDuration(row.log.check_in_at, row.log.check_out_at)
                        : "—"}
                    </td>
                    <td className="px-4 py-4">
                      <span
                        className={cn(
                          "inline-flex rounded-full px-3 py-1 text-xs font-medium capitalize",
                          getStatusBadgeClass((row.log.status ?? "present") as "present" | "late" | "absent"),
                        )}
                      >
                        {row.log.status ?? "present"}
                      </span>
                    </td>
                    <td className="px-4 py-4 text-sm text-slate-700" title={row.log.notes ?? undefined}>
                      {truncateNotes(row.log.notes)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500">
            Showing {showingFrom}–{showingTo} of {totalCount} records
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={() => setPage((current) => Math.max(1, current - 1))}
              disabled={page === 1}
              className="min-h-[44px] rounded-2xl border border-slate-200 px-4 text-sm font-medium text-slate-700 disabled:opacity-50"
            >
              ← Previous
            </button>
            <button
              type="button"
              onClick={() => setPage((current) => current + 1)}
              disabled={page * PAGE_SIZE >= totalCount}
              className="min-h-[44px] rounded-2xl border border-slate-200 px-4 text-sm font-medium text-slate-700 disabled:opacity-50"
            >
              Next →
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
