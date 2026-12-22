"use client";
// Offline copy, update notice and installing.
import { useSyncExternalStore } from "react";

/** Registers the service worker. `onUpdate` runs when a newer version has taken over this tab. */
export function registerWorker(onUpdate: () => void) {
  if (!("serviceWorker" in navigator)) return;
  if (process.env.NODE_ENV !== "production") {
    // A worker left on this port by a production build would serve old files
    navigator.serviceWorker.getRegistrations().then((all) => all.forEach((r) => r.unregister())).catch(() => {});
    return;
  }
  const first = !navigator.serviceWorker.controller;
  let told = false;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (first || told) return;
    told = true;
    onUpdate();
  });
  navigator.serviceWorker.register("/sw.js").then((reg) => {
    document.addEventListener("visibilitychange", () => { if (!document.hidden) reg.update().catch(() => {}); });
  }).catch(() => {});
}

type InstallState = "installed" | "available" | "unavailable";
interface InstallPrompt extends Event { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: string }> }
let prompt: InstallPrompt | null = null, installed = false;
const listeners = new Set<() => void>();
const tell = () => listeners.forEach((l) => l());
if (typeof window !== "undefined") {
  installed = matchMedia("(display-mode: standalone)").matches;
  window.addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); prompt = e as InstallPrompt; tell(); });
  window.addEventListener("appinstalled", () => { installed = true; prompt = null; tell(); });
}
const subscribe = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
const state = (): InstallState => (installed ? "installed" : prompt ? "available" : "unavailable");
export const useInstall = () => useSyncExternalStore(subscribe, state, () => "unavailable" as const);
export async function install() {
  const p = prompt;
  if (!p) return;
  prompt = null;
  await p.prompt();
  tell();
}
