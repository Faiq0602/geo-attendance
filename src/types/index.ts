import type { Database } from "./database.types";

export type Profile = Database["public"]["Tables"]["profiles"]["Row"];
export type AttendanceLog = Database["public"]["Tables"]["attendance_logs"]["Row"];
export type OfficeConfig = Database["public"]["Tables"]["office_config"]["Row"];
export type UserRole = Profile["role"];
export type AttendanceStatus = NonNullable<AttendanceLog["status"]>;
