"use client";

import { useEffect, useMemo, useState } from "react";
import toast from "react-hot-toast";
import { AttendanceCard } from "@/components/AttendanceCard";
import { CameraCapture } from "@/components/CameraCapture";
import { GeofenceStatus } from "@/components/GeofenceStatus";
import { useAttendance } from "@/hooks/useAttendance";
import { useGeolocation } from "@/hooks/useGeolocation";
import { useProfile } from "@/hooks/useProfile";
import { formatLongDate, formatTime, getGreeting } from "@/lib/utils";

type CaptureMode = "check-in" | "check-out" | null;

export default function DashboardPage() {
  const { profile } = useProfile();
  const { latitude, longitude, error: locationError, loading: locationLoading, refresh: refreshLocation } = useGeolocation();
  const { officeConfig, todayLog, loading, getDistance, canMarkAttendance, checkIn, checkOut } = useAttendance(profile);
  const [currentTime, setCurrentTime] = useState(new Date());
  const [captureMode, setCaptureMode] = useState<CaptureMode>(null);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setCurrentTime(new Date());
    }, 1000);

    return () => window.clearInterval(interval);
  }, []);

  const distanceMeters = useMemo(() => getDistance(latitude, longitude), [getDistance, latitude, longitude]);
  const insideGeofence = canMarkAttendance(latitude, longitude);
  const disabledReason = locationError
    ? locationError
    : !insideGeofence
      ? "You must be inside the office geofence to continue"
      : undefined;

  const handleActionClick = () => {
    if (!insideGeofence) {
      toast.error("You need to be inside the office geofence first.");
      return;
    }

    setCaptureMode(todayLog?.check_in_at && !todayLog.check_out_at ? "check-out" : "check-in");
  };

  const handleRetryToast = (mode: Exclude<CaptureMode, null>) => {
    toast.custom((currentToast) => (
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-soft">
        <p className="text-sm font-medium text-slate-900">Upload failed. Try capturing the photo again.</p>
        <button
          type="button"
          onClick={() => {
            toast.dismiss(currentToast.id);
            setCaptureMode(mode);
          }}
          className="mt-3 min-h-[44px] rounded-xl bg-indigo-600 px-4 text-sm font-semibold text-white"
        >
          Retry
        </button>
      </div>
    ));
  };

  const handleSubmitCapture = async (file: File, onProgress: (progress: number) => void) => {
    if (latitude === null || longitude === null) {
      throw new Error("Current location is unavailable");
    }

    try {
      if (captureMode === "check-in") {
        const checkedInAt = await checkIn({ file, latitude, longitude, onProgress });
        toast.success(`Checked in at ${formatTime(checkedInAt.toISOString())} \u2713`);
        return;
      }

      const checkedOutAt = await checkOut({ file, latitude, longitude, onProgress });
      toast.success(`Checked out at ${formatTime(checkedOutAt.toISOString())} \u2713`);
    } catch (error) {
      handleRetryToast(captureMode ?? "check-in");
      throw error;
    }
  };

  if (!profile || loading) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-3xl bg-white" />
        <div className="h-36 animate-pulse rounded-3xl bg-white" />
        <div className="h-56 animate-pulse rounded-3xl bg-white" />
      </div>
    );
  }

  return (
    <>
      <section className="rounded-[28px] bg-gradient-to-br from-indigo-600 to-sky-500 p-5 text-white shadow-soft">
        <p className="text-sm font-medium text-indigo-100">Good {getGreeting(currentTime)}, {profile.full_name}</p>
        <h1 className="mt-2 text-3xl font-semibold tracking-tight">Ready to mark your attendance</h1>
        <p className="mt-2 text-sm text-indigo-100">{formatLongDate(currentTime)}</p>
      </section>

      <div className="mt-5 space-y-5">
        <GeofenceStatus
          inside={insideGeofence}
          distanceMeters={distanceMeters}
          loading={locationLoading}
          error={locationError}
          officeLabel={officeConfig?.label}
          onRefresh={refreshLocation}
        />

        <AttendanceCard
          todayLog={todayLog}
          currentTime={formatTime(currentTime.toISOString())}
          actionLabel={todayLog?.check_in_at && !todayLog.check_out_at ? "Check Out" : "Check In"}
          actionDisabled={!insideGeofence || Boolean(locationError)}
          actionDisabledReason={disabledReason}
          onAction={handleActionClick}
        />
      </div>

      <CameraCapture
        isOpen={captureMode !== null}
        title={captureMode === "check-out" ? "Capture check-out selfie" : "Capture check-in selfie"}
        submitLabel="Use Photo"
        onClose={() => setCaptureMode(null)}
        onSubmit={handleSubmitCapture}
      />
    </>
  );
}
