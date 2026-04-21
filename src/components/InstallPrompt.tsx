"use client";

import { useEffect, useMemo, useState } from "react";

type DeferredBeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

const DISMISSED_KEY = "pwa-prompt-dismissed";

function isStandalone() {
  if (typeof window === "undefined") {
    return false;
  }

  return window.matchMedia("(display-mode: standalone)").matches;
}

function isIosInstallable() {
  if (typeof window === "undefined") {
    return false;
  }

  return /iphone|ipad|ipod/i.test(window.navigator.userAgent) && !(window.navigator as Navigator & { standalone?: boolean }).standalone;
}

export function InstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<DeferredBeforeInstallPromptEvent | null>(null);
  const [dismissed, setDismissed] = useState(true);
  const iosInstallable = useMemo(() => isIosInstallable(), []);
  const standalone = useMemo(() => isStandalone(), []);

  useEffect(() => {
    if (typeof window === "undefined" || standalone) {
      return;
    }

    const wasDismissed = window.localStorage.getItem(DISMISSED_KEY) === "true";
    setDismissed(wasDismissed);

    const handleBeforeInstallPrompt = (event: Event) => {
      event.preventDefault();
      setDeferredPrompt(event as DeferredBeforeInstallPromptEvent);
    };

    window.addEventListener("beforeinstallprompt", handleBeforeInstallPrompt);

    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstallPrompt);
    };
  }, [standalone]);

  if (standalone || dismissed) {
    return null;
  }

  const dismiss = () => {
    if (typeof window !== "undefined") {
      window.localStorage.setItem(DISMISSED_KEY, "true");
    }

    setDismissed(true);
  };

  const install = async () => {
    if (!deferredPrompt) {
      return;
    }

    await deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    dismiss();
  };

  return (
    <div className="fixed inset-x-4 bottom-24 z-40 rounded-3xl border border-indigo-100 bg-white p-4 shadow-soft md:left-auto md:right-6 md:w-[360px] md:bottom-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900">
            {iosInstallable && !deferredPrompt
              ? "To install on iOS: tap Share (\u238B) then 'Add to Home Screen'"
              : "Add Attendance to your home screen for the best experience"}
          </p>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="min-h-[44px] rounded-xl px-3 text-sm font-medium text-slate-500"
          aria-label="Dismiss install prompt"
        >
          ✕
        </button>
      </div>

      {!iosInstallable && deferredPrompt ? (
        <button
          type="button"
          onClick={() => {
            void install();
          }}
          className="mt-4 min-h-[48px] rounded-2xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white"
        >
          Install App
        </button>
      ) : null}
    </div>
  );
}
