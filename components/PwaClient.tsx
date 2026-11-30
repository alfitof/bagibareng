"use client";

import { useEffect } from "react";

/**
 * Port of Rayce's pwa-update + app-mode plugins.
 *
 * 1. Keep the installed PWA up to date: iOS resumes a home-screen app from memory, so the
 *    service worker never re-checks. Ask it to whenever the app comes back to the
 *    foreground (at most once a minute) and every 30 minutes; when a new worker takes
 *    over (not the very first install) reload once.
 * 2. Installed (standalone) mode feels native: no long-press menus / link previews / text
 *    selection, no pinch or double-tap zoom. CSS side: `html.app-mode` in globals.css.
 *    Normal browser tabs keep zoom. Elements with [data-allow-save] keep long-press.
 */
export default function PwaClient() {
  useEffect(() => {
    let cleanupSw: (() => void) | undefined;
    // ── dev: never run behind a service worker ─────────────────────
    // A worker left over from a production run on the same localhost origin would keep
    // answering with old cached CSS/JS (stale styles + hydration mismatches). Remove it,
    // clear its caches, and reload once if it was controlling this page.
    if ("serviceWorker" in navigator && process.env.NODE_ENV !== "production") {
      (async () => {
        const regs = await navigator.serviceWorker.getRegistrations();
        if (!regs.length) return;
        await Promise.all(regs.map((r) => r.unregister()));
        if ("caches" in window) await Promise.all((await caches.keys()).map((k) => caches.delete(k)));
        if (navigator.serviceWorker.controller) location.reload();
      })().catch(() => {});
    }
    // ── service worker + auto update ───────────────────────────────
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      const hadController = !!navigator.serviceWorker.controller;
      let reloading = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!hadController || reloading) return;
        reloading = true;
        location.reload();
      });
      navigator.serviceWorker
        .register("/sw.js", { scope: "/", updateViaCache: "none" })
        .catch(() => {});

      const check = async () => {
        try {
          const reg = await navigator.serviceWorker.getRegistration();
          await reg?.update();
        } catch {
          /* offline or no worker yet — try again next time */
        }
      };
      let lastCheck = Date.now();
      const onVisible = () => {
        if (
          document.visibilityState !== "visible" ||
          Date.now() - lastCheck < 60_000
        )
          return;
        lastCheck = Date.now();
        check();
      };
      document.addEventListener("visibilitychange", onVisible);
      const timer = setInterval(check, 30 * 60_000);
      cleanupSw = () => {
        document.removeEventListener("visibilitychange", onVisible);
        clearInterval(timer);
      };
    }

    // ── native-app feel, standalone only ───────────────────────────
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as Navigator & { standalone?: boolean }).standalone === true;
    if (!standalone) return () => cleanupSw?.();

    document.documentElement.classList.add("app-mode");
    document
      .querySelector('meta[name="viewport"]')
      ?.setAttribute(
        "content",
        "width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no, viewport-fit=cover",
      );

    const inCanvas = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest("canvas");
    const allowSave = (t: EventTarget | null) =>
      t instanceof Element && !!t.closest("[data-allow-save]");

    const onContext = (e: Event) => {
      if (!allowSave(e.target)) e.preventDefault();
    };
    const onGesture = (e: Event) => {
      if (!inCanvas(e.target)) e.preventDefault();
    };
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches.length > 1 && !inCanvas(e.target)) e.preventDefault();
    };
    document.addEventListener("contextmenu", onContext, { capture: true });
    const gestures = ["gesturestart", "gesturechange", "gestureend"];
    for (const g of gestures)
      document.addEventListener(g, onGesture, { passive: false });
    document.addEventListener("touchmove", onTouchMove, { passive: false });

    return () => {
      cleanupSw?.();
      document.removeEventListener("contextmenu", onContext, { capture: true });
      for (const g of gestures) document.removeEventListener(g, onGesture);
      document.removeEventListener("touchmove", onTouchMove);
    };
  }, []);

  return null;
}
