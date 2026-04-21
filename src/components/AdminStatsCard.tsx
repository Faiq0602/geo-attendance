import { cn } from "@/lib/utils";

type AdminStatsCardProps = {
  label: string;
  value: number;
  color: "indigo" | "green" | "amber" | "red";
  icon?: React.ReactNode;
};

const colorMap: Record<AdminStatsCardProps["color"], string> = {
  indigo: "border-indigo-600",
  green: "border-green-500",
  amber: "border-amber-500",
  red: "border-red-500",
};

export function AdminStatsCard({ label, value, color, icon }: AdminStatsCardProps) {
  return (
    <div className={cn("rounded-2xl border-l-4 bg-white p-4 shadow-sm", colorMap[color])}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-4xl font-bold tracking-tight text-slate-900">{value}</p>
          <p className="mt-2 text-sm text-slate-500">{label}</p>
        </div>
        {icon ? <div className="text-slate-400">{icon}</div> : null}
      </div>
    </div>
  );
}
