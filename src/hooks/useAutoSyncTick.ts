"use client";

import { useEffect, useRef } from "react";

interface UseAutoSyncOptions {
  enabled?: boolean;
  intervalMs?: number;
  minGapMs?: number;
  onSync: () => void;
}

/**
 * Triggers a silent background sync when the user returns to the app/tab
 * (focus / visibilitychange) and periodically while the screen is visible.
 */
export function useAutoSync({
  enabled = true,
  intervalMs = 25000,
  minGapMs = 2500,
  onSync,
}: UseAutoSyncOptions) {
  const lastSyncRef = useRef<number>(0);
  const onSyncRef = useRef(onSync);

  useEffect(() => {
    onSyncRef.current = onSync;
  }, [onSync]);

  useEffect(() => {
    if (!enabled) return;

    const triggerIfAllowed = () => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") {
        return;
      }
      const now = Date.now();
      if (now - lastSyncRef.current < minGapMs) return;
      lastSyncRef.current = now;
      onSyncRef.current();
    };

    const handleVisibility = () => {
      if (document.visibilityState === "visible") {
        triggerIfAllowed();
      }
    };

    const handleFocus = () => {
      triggerIfAllowed();
    };

    document.addEventListener("visibilitychange", handleVisibility);
    window.addEventListener("focus", handleFocus);

    const timer = window.setInterval(triggerIfAllowed, intervalMs);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      window.removeEventListener("focus", handleFocus);
      window.clearInterval(timer);
    };
  }, [enabled, intervalMs, minGapMs]);
}
