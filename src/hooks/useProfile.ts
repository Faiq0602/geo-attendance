"use client";

import { useAuthContext } from "@/components/AuthProvider";

export function useProfile() {
  return useAuthContext();
}
