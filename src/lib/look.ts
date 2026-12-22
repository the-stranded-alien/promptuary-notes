"use client";
// Theme and contrast. The script in app/layout.tsx puts the saved look on <html> before
// the first paint; this keeps it right afterwards. No saved theme means "follow the system".
import { useCallback, useEffect, useState } from "react";
import { flushSync } from "react-dom";

export type Theme = "system" | "light" | "dark";
interface Look { theme: Theme; dark: boolean; contrast: boolean }

const THEME = "tt-theme", CONTRAST = "notes-contrast"; // names from 0.1.0 and 0.2.0
const refused = new Map<string, string | null>(); // choices the browser wouldn't save last for this visit
const get = (key: string) => {
  if (refused.has(key)) return refused.get(key) ?? null;
  try { return localStorage.getItem(key); } catch { return null; }
};
const set = (key: string, value: string | null) => {
  try { if (value === null) localStorage.removeItem(key); else localStorage.setItem(key, value); refused.delete(key); } catch { refused.set(key, value); }
};
const asks = (query: string) => matchMedia(query).matches;

function read(): Look {
  const saved = get(THEME), contrast = get(CONTRAST);
  const theme: Theme = saved === "dark" || saved === "light" ? saved : "system";
  return {
    theme,
    dark: theme === "dark" || (theme === "system" && asks("(prefers-color-scheme: dark)")),
    contrast: contrast ? contrast === "high" : asks("(prefers-contrast: more)"),
  };
}

function paint({ dark, contrast }: Look) {
  const root = document.documentElement;
  root.classList.toggle("dark", dark);
  root.classList.toggle("high-contrast", contrast);
  const surface = getComputedStyle(root).getPropertyValue("--surface").trim();
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", surface));
}

export function useLook() {
  const [look, setLook] = useState(read);
  const refresh = useCallback(() => {
    const next = read();
    const apply = () => { paint(next); setLook(next); };
    if (!document.startViewTransition || document.hidden || asks("(prefers-reduced-motion: reduce)")) apply();
    else document.startViewTransition(() => flushSync(apply));
  }, []);
  useEffect(() => {
    paint(read());
    const onStorage = (e: StorageEvent) => { if (e.key === THEME || e.key === CONTRAST || e.key === null) refresh(); };
    const system = [matchMedia("(prefers-color-scheme: dark)"), matchMedia("(prefers-contrast: more)")];
    window.addEventListener("storage", onStorage);
    system.forEach((m) => m.addEventListener("change", refresh));
    return () => { window.removeEventListener("storage", onStorage); system.forEach((m) => m.removeEventListener("change", refresh)); };
  }, [refresh]);
  const setTheme = useCallback((t: Theme) => { set(THEME, t === "system" ? null : t); refresh(); }, [refresh]);
  const setContrast = useCallback((on: boolean) => { set(CONTRAST, on ? "high" : "normal"); refresh(); }, [refresh]);
  return { ...look, setTheme, setContrast };
}
