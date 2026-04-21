import { cn } from "@/lib/utils";

type GeofenceStatusProps = {
  inside: boolean;
  distanceMeters: number | null;
  loading: boolean;
  error: string | null;
  officeLabel?: string;
  onRefresh: () => void;
};

export function GeofenceStatus({
  inside,
  distanceMeters,
  loading,
  error,
  officeLabel,
  onRefresh,
}: GeofenceStatusProps) {
  const badgeCopy =
    distanceMeters === null
      ? "Waiting for your location"
      : inside
        ? `You are inside the office (${distanceMeters}m away)`
        : `You are outside the office (${distanceMeters}m away)`;

  return (
    <section className="rounded-2xl bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">Office geofence</p>
          <p className="mt-1 text-sm text-slate-500">{officeLabel ?? "Office location not configured yet"}</p>
        </div>
        <button
          type="button"
          onClick={onRefresh}
          className="min-h-[44px] rounded-xl border border-slate-200 px-3 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Refresh Location
        </button>
      </div>

      <div
        className={cn(
          "mt-4 inline-flex rounded-full px-3 py-1.5 text-sm font-medium",
          inside ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700",
        )}
      >
        {loading ? "Checking your location..." : badgeCopy}
      </div>

      {error ? (
        <div className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      ) : null}
    </section>
  );
}
