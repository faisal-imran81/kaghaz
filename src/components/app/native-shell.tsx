"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

type CapacitorGlobal = { isNativePlatform?: () => boolean };

/** True inside the Kaghaz iPhone app, whose shell puts Capacitor on window. */
export function inNativeApp(): boolean {
  if (typeof window === "undefined") return false;
  const cap = (window as { Capacitor?: CapacitorGlobal }).Capacitor;
  return cap?.isNativePlatform?.() === true;
}

/**
 * Joins the page to the iPhone app around it: hides the launch screen once the
 * page has drawn, and refreshes what is shown when the app comes back to the
 * front, so a bill paid elsewhere does not still look due. In a browser it
 * does nothing and loads no app code.
 */
export function NativeShell() {
  const router = useRouter();

  useEffect(() => {
    if (!inNativeApp()) return;
    document.documentElement.dataset.app = "ios";

    let stop: (() => void) | undefined;
    let cancelled = false;

    void (async () => {
      const [{ SplashScreen }, { App }] = await Promise.all([
        import("@capacitor/splash-screen"),
        import("@capacitor/app"),
      ]);
      if (cancelled) return;
      await SplashScreen.hide();
      const resume = await App.addListener("resume", () => router.refresh());
      if (cancelled) void resume.remove();
      else stop = () => void resume.remove();
    })();

    return () => {
      cancelled = true;
      stop?.();
    };
  }, [router]);

  return null;
}
