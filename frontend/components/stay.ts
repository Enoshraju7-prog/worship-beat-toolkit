"use client";
import { useEffect } from "react";

/** a phone that goes dark would stop the sending, so its screen stays on */
export function useAwake(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let lock: Promise<WakeLockSentinel | null | undefined>;
    const hold = () => void (document.visibilityState === "visible" && (lock = Promise.resolve(navigator.wakeLock?.request("screen")).catch(() => null)));
    hold();
    document.addEventListener("visibilitychange", hold);
    return () => (document.removeEventListener("visibilitychange", hold), void lock?.then((l) => l?.release()));
  }, [on]);
}

/** ask before the page is closed: something is still being sent */
export function useStay(on: boolean) {
  useEffect(() => {
    if (!on) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", stay);
    return () => window.removeEventListener("beforeunload", stay);
  }, [on]);
}
