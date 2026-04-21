"use client";

import { useCallback, useEffect, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { getDistanceInMeters, isInsideGeofence } from "@/lib/geo";
import type { Database } from "@/types/database.types";
import type { AttendanceLog, OfficeConfig, Profile } from "@/types";

type UploadProgressHandler = (progress: number) => void;

type AttendanceActionArgs = {
  file: File;
  latitude: number;
  longitude: number;
  onProgress?: UploadProgressHandler;
};

function getLocalDateString(date = new Date()) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function uploadWithProgress(
  accessToken: string,
  path: string,
  file: File,
  onProgress?: UploadProgressHandler,
) {
  return new Promise<void>((resolve, reject) => {
    const url = `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/attendance-photos/${path}`;
    const xhr = new XMLHttpRequest();

    xhr.upload.addEventListener("progress", (event) => {
      if (!event.lengthComputable || !onProgress) {
        return;
      }

      onProgress(Math.round((event.loaded / event.total) * 100));
    });

    xhr.addEventListener("load", () => {
      if (xhr.status >= 200 && xhr.status < 300) {
        onProgress?.(100);
        resolve();
        return;
      }

      reject(new Error("Upload failed"));
    });

    xhr.addEventListener("error", () => {
      reject(new Error("Upload failed"));
    });

    xhr.open("POST", url);
    xhr.setRequestHeader("Authorization", `Bearer ${accessToken}`);
    xhr.setRequestHeader("x-upsert", "true");
    xhr.setRequestHeader("Content-Type", file.type || "image/jpeg");
    xhr.send(file);
  });
}

export function useAttendance(profile: Profile | null) {
  const [officeConfig, setOfficeConfig] = useState<OfficeConfig | null>(null);
  const [todayLog, setTodayLog] = useState<AttendanceLog | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchAttendance = useCallback(async () => {
    if (!profile) {
      setOfficeConfig(null);
      setTodayLog(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const supabase = createClient();
    const date = getLocalDateString();

    const [{ data: officeData, error: officeError }, { data: logData, error: logError }] =
      await Promise.all([
        supabase
          .from("office_config")
          .select("*")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
        supabase
          .from("attendance_logs")
          .select("*")
          .eq("user_id", profile.id)
          .eq("date", date)
          .maybeSingle(),
      ]);

    if (officeError) {
      throw officeError;
    }

    if (logError) {
      throw logError;
    }

    setOfficeConfig(officeData);
    setTodayLog(logData);
    setLoading(false);
  }, [profile]);

  useEffect(() => {
    void fetchAttendance().catch(() => {
      setLoading(false);
    });
  }, [fetchAttendance]);

  const getDistance = useCallback(
    (latitude: number | null, longitude: number | null) => {
      if (!officeConfig || latitude === null || longitude === null) {
        return null;
      }

      return getDistanceInMeters(latitude, longitude, officeConfig.latitude, officeConfig.longitude);
    },
    [officeConfig],
  );

  const canMarkAttendance = useCallback(
    (latitude: number | null, longitude: number | null) => {
      if (!officeConfig || latitude === null || longitude === null) {
        return false;
      }

      return isInsideGeofence(
        latitude,
        longitude,
        officeConfig.latitude,
        officeConfig.longitude,
        officeConfig.radius_meters,
      );
    },
    [officeConfig],
  );

  const uploadPhotoAndGetUrl = useCallback(
    async (file: File, slot: "check-in" | "check-out", onProgress?: UploadProgressHandler) => {
      if (!profile) {
        throw new Error("You must be signed in");
      }

      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        throw new Error("Your session has expired. Please log in again.");
      }

      const date = getLocalDateString();
      const path = `${profile.id}/${date}/${slot}.jpg`;

      await uploadWithProgress(session.access_token, path, file, onProgress);

      const { data: signedUrlData, error: signedUrlError } = await supabase.storage
        .from("attendance-photos")
        .createSignedUrl(path, 60 * 60 * 24 * 365);

      if (signedUrlError || !signedUrlData?.signedUrl) {
        throw signedUrlError ?? new Error("Could not create signed URL");
      }

      return signedUrlData.signedUrl;
    },
    [profile],
  );

  const checkIn = useCallback(
    async ({ file, latitude, longitude, onProgress }: AttendanceActionArgs) => {
      if (!profile || !officeConfig) {
        throw new Error("Office configuration is missing");
      }

      if (
        !isInsideGeofence(
          latitude,
          longitude,
          officeConfig.latitude,
          officeConfig.longitude,
          officeConfig.radius_meters,
        )
      ) {
        throw new Error("You must be inside the office geofence to check in");
      }

      const supabase = createClient();
      const now = new Date();
      const checkInPhotoUrl = await uploadPhotoAndGetUrl(file, "check-in", onProgress);
      const isLate = now.getHours() > 9 || (now.getHours() === 9 && now.getMinutes() > 30);

      const insertPayload = {
        user_id: profile.id,
        date: getLocalDateString(now),
        check_in_at: now.toISOString(),
        check_in_latitude: latitude,
        check_in_longitude: longitude,
        check_in_photo_url: checkInPhotoUrl,
        status: isLate ? "late" : "present",
      } satisfies Database["public"]["Tables"]["attendance_logs"]["Insert"];

      const { error } = await supabase.from("attendance_logs").insert(insertPayload as never);

      if (error) {
        throw error;
      }

      await fetchAttendance();
      return now;
    },
    [fetchAttendance, officeConfig, profile, uploadPhotoAndGetUrl],
  );

  const checkOut = useCallback(
    async ({ file, latitude, longitude, onProgress }: AttendanceActionArgs) => {
      if (!profile || !officeConfig || !todayLog) {
        throw new Error("No active attendance log found for today");
      }

      if (
        !isInsideGeofence(
          latitude,
          longitude,
          officeConfig.latitude,
          officeConfig.longitude,
          officeConfig.radius_meters,
        )
      ) {
        throw new Error("You must be inside the office geofence to check out");
      }

      const supabase = createClient();
      const now = new Date();
      const checkOutPhotoUrl = await uploadPhotoAndGetUrl(file, "check-out", onProgress);

      const updatePayload = {
        check_out_at: now.toISOString(),
        check_out_latitude: latitude,
        check_out_longitude: longitude,
        check_out_photo_url: checkOutPhotoUrl,
      } satisfies Database["public"]["Tables"]["attendance_logs"]["Update"];

      const { error } = await supabase
        .from("attendance_logs")
        .update(updatePayload as never)
        .eq("id", todayLog.id);

      if (error) {
        throw error;
      }

      await fetchAttendance();
      return now;
    },
    [fetchAttendance, officeConfig, profile, todayLog, uploadPhotoAndGetUrl],
  );

  return {
    officeConfig,
    todayLog,
    loading,
    refresh: fetchAttendance,
    getDistance,
    canMarkAttendance,
    checkIn,
    checkOut,
  };
}
