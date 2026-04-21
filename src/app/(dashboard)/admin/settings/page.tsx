"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import toast from "react-hot-toast";
import { markAllAbsentToday } from "./actions";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database.types";
import type { OfficeConfig } from "@/types";

function getTodayDateString() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

type FormState = {
  label: string;
  latitude: string;
  longitude: string;
  radius: string;
};

export default function AdminSettingsPage() {
  const [officeConfig, setOfficeConfig] = useState<OfficeConfig | null>(null);
  const [formState, setFormState] = useState<FormState>({
    label: "",
    latitude: "",
    longitude: "",
    radius: "100",
  });
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [capturedLocation, setCapturedLocation] = useState(false);
  const [isPending, startTransition] = useTransition();

  const fetchConfig = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from("office_config")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const config = (data ?? null) as OfficeConfig | null;
    setOfficeConfig(config);
    setFormState({
      label: config?.label ?? "",
      latitude: config?.latitude?.toString() ?? "",
      longitude: config?.longitude?.toString() ?? "",
      radius: config?.radius_meters?.toString() ?? "100",
    });
    setLoading(false);
  };

  useEffect(() => {
    void fetchConfig();
  }, []);

  const currentSummary = useMemo(() => {
    if (!officeConfig) {
      return null;
    }

    return `Employees must be within ${officeConfig.radius_meters}m of (${officeConfig.latitude}, ${officeConfig.longitude}) to mark attendance`;
  }, [officeConfig]);

  const useCurrentLocation = () => {
    if (typeof window === "undefined" || !navigator.geolocation) {
      toast.error("Geolocation is not supported on this device.");
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        setFormState((current) => ({
          ...current,
          latitude: String(position.coords.latitude),
          longitude: String(position.coords.longitude),
        }));
        setCapturedLocation(true);
      },
      () => {
        toast.error("Could not capture your current location.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  const saveSettings = async () => {
    if (!formState.label.trim()) {
      toast.error("Office label is required.");
      return;
    }

    const latitude = Number(formState.latitude);
    const longitude = Number(formState.longitude);
    const radius = Number(formState.radius);

    if (Number.isNaN(latitude) || Number.isNaN(longitude) || Number.isNaN(radius)) {
      toast.error("Enter valid latitude, longitude, and radius values.");
      return;
    }

    setSaving(true);
    const supabase = createClient();

    if (officeConfig) {
      const updatePayload = {
        label: formState.label.trim(),
        latitude,
        longitude,
        radius_meters: radius,
      } satisfies Database["public"]["Tables"]["office_config"]["Update"];

      const { error } = await supabase.from("office_config").update(updatePayload as never).eq("id", officeConfig.id);

      if (error) {
        toast.error(error.message);
        setSaving(false);
        return;
      }
    } else {
      const insertPayload = {
        label: formState.label.trim(),
        latitude,
        longitude,
        radius_meters: radius,
      } satisfies Database["public"]["Tables"]["office_config"]["Insert"];

      const { error } = await supabase.from("office_config").insert(insertPayload as never);

      if (error) {
        toast.error(error.message);
        setSaving(false);
        return;
      }
    }

    toast.success("Office settings saved ✓");
    setSaving(false);
    setCapturedLocation(false);
    await fetchConfig();
  };

  const markAbsent = () => {
    if (!window.confirm("This will mark all employees with no check-in today as Absent. Continue?")) {
      return;
    }

    startTransition(async () => {
      try {
        const result = await markAllAbsentToday(getTodayDateString());
        toast.success(
          result.inserted > 0
            ? `${result.inserted} employees marked absent for today`
            : "No employees needed to be marked absent",
        );
      } catch (error) {
        toast.error(error instanceof Error ? error.message : "Could not mark employees absent");
      }
    });
  };

  if (loading) {
    return (
      <div className="space-y-5">
        <div className="h-24 animate-pulse rounded-3xl bg-white shadow-sm" />
        <div className="h-96 animate-pulse rounded-3xl bg-white shadow-sm" />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <section className="rounded-[28px] bg-white p-5 shadow-sm">
        <h1 className="text-2xl font-semibold text-slate-900">Office Settings</h1>
      </section>

      <section className="rounded-[28px] bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Geofence Configuration</h2>

        <div className="mt-5 grid gap-4 lg:grid-cols-2">
          <div>
            <label htmlFor="officeLabel" className="text-sm font-medium text-slate-700">
              Office Label
            </label>
            <input
              id="officeLabel"
              value={formState.label}
              onChange={(event) => setFormState((current) => ({ ...current, label: event.target.value }))}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="radius" className="text-sm font-medium text-slate-700">
              Radius
            </label>
            <div className="mt-2 flex items-center gap-3">
              <input
                id="radius"
                type="number"
                min={10}
                max={1000}
                value={formState.radius}
                onChange={(event) => setFormState((current) => ({ ...current, radius: event.target.value }))}
                className="min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
              />
              <span className="text-sm text-slate-500">meters</span>
            </div>
          </div>

          <div>
            <label htmlFor="latitude" className="text-sm font-medium text-slate-700">
              Latitude
            </label>
            <input
              id="latitude"
              type="number"
              step="any"
              value={formState.latitude}
              onChange={(event) => setFormState((current) => ({ ...current, latitude: event.target.value }))}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
            />
          </div>

          <div>
            <label htmlFor="longitude" className="text-sm font-medium text-slate-700">
              Longitude
            </label>
            <input
              id="longitude"
              type="number"
              step="any"
              value={formState.longitude}
              onChange={(event) => setFormState((current) => ({ ...current, longitude: event.target.value }))}
              className="mt-2 min-h-[48px] w-full rounded-2xl border border-slate-200 px-4 text-sm outline-none transition focus:border-indigo-500"
            />
          </div>
        </div>

        <div className="mt-5 flex flex-col gap-3 sm:flex-row">
          <button
            type="button"
            onClick={useCurrentLocation}
            className="min-h-[48px] rounded-2xl border border-slate-200 px-4 py-3 text-sm font-semibold text-slate-700"
          >
            Use My Current Location
          </button>
          <button
            type="button"
            onClick={() => {
              void saveSettings();
            }}
            disabled={saving}
            className="min-h-[48px] rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:bg-slate-300"
          >
            Save Settings
          </button>
        </div>

        {capturedLocation ? (
          <p className="mt-3 text-sm font-medium text-green-600">Location captured ✓</p>
        ) : null}

        <div className="mt-6 rounded-2xl bg-slate-50 p-4">
          <p className="text-sm font-semibold text-slate-900">Current saved configuration</p>
          {officeConfig ? (
            <div className="mt-3 space-y-2 text-sm text-slate-600">
              <p>
                <span className="font-medium text-slate-900">Label:</span> {officeConfig.label}
              </p>
              <p>
                <span className="font-medium text-slate-900">Coordinates:</span> {officeConfig.latitude},{" "}
                {officeConfig.longitude}
              </p>
              <p>
                <span className="font-medium text-slate-900">Radius:</span> {officeConfig.radius_meters} meters
              </p>
              <p>{currentSummary}</p>
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500">No office settings saved yet.</p>
          )}
        </div>
      </section>

      <section className="rounded-[28px] border border-red-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-red-700">Danger Zone</h2>
        <p className="mt-2 text-sm text-slate-600">
          Mark all employees with no attendance record today as absent. This uses the service role key through a
          server action to insert missing records.
        </p>
        <button
          type="button"
          onClick={markAbsent}
          disabled={isPending}
          className="mt-5 min-h-[48px] rounded-2xl bg-red-500 px-4 py-3 text-sm font-semibold text-white disabled:bg-red-300"
        >
          Mark All As Absent Today
        </button>
      </section>
    </div>
  );
}
