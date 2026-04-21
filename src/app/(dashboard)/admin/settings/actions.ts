"use server";

import { createClient as createServerClient } from "@/lib/supabase/server";
import { createServiceRoleClient } from "@/lib/supabase/service-role";
import type { AttendanceLog, Profile } from "@/types";

export async function markAllAbsentToday(targetDate: string) {
  const supabase = createServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    throw new Error("Unauthorized");
  }

  const { data: isAdmin } = await supabase.rpc("is_admin");
  if (!isAdmin) {
    throw new Error("Forbidden");
  }

  const serviceClient = createServiceRoleClient();
  const { data: employees, error: employeesError } = await serviceClient
    .from("profiles")
    .select("*")
    .eq("role", "employee")
    .order("full_name", { ascending: true });

  if (employeesError) {
    throw employeesError;
  }

  const { data: existingLogs, error: logsError } = await serviceClient
    .from("attendance_logs")
    .select("user_id")
    .eq("date", targetDate);

  if (logsError) {
    throw logsError;
  }

  const typedEmployees = (employees ?? []) as unknown as Profile[];
  const typedLogs = (existingLogs ?? []) as unknown as AttendanceLog[];
  const existingUserIds = new Set(typedLogs.map((log) => log.user_id).filter(Boolean));
  const missingEmployees = typedEmployees.filter((employee) => !existingUserIds.has(employee.id));

  if (missingEmployees.length === 0) {
    return { inserted: 0 };
  }

  const { error: insertError } = await serviceClient.from("attendance_logs").insert(
    missingEmployees.map((employee) => ({
      user_id: employee.id,
      date: targetDate,
      status: "absent" as const,
      notes: "Marked absent by admin",
    })) as never,
  );

  if (insertError) {
    throw insertError;
  }

  return { inserted: missingEmployees.length };
}
