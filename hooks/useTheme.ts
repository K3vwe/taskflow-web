"use client";
import {
  useCallback,
  useLayoutEffect,
  useMemo,
  useSyncExternalStore,
} from "react";
import { decode, prefix, type Preferences } from "@/lib/preferences";
export type { Theme } from "@/lib/preferences";

const eventName = "taskflow:preferences-changed";
const memory = new Map<string, string>();
const query = "(prefers-color-scheme: dark)";
function read(key: string) {
  const temporary = memory.get(key);
  if (temporary) return temporary;
  try {
    const saved = localStorage.getItem(key);
    if (saved !== null) return saved;
    const legacy = localStorage.getItem("theme");
    if (legacy === "light" || legacy === "dark")
      return JSON.stringify({ mode: legacy });
  } catch {
    return null;
  }
  return null;
}
function subscribe(refresh: () => void) {
  window.addEventListener(eventName, refresh);
  window.addEventListener("storage", refresh);
  return () => {
    window.removeEventListener(eventName, refresh);
    window.removeEventListener("storage", refresh);
  };
}
function watchSystem(refresh: () => void) {
  const media = window.matchMedia(query);
  media.addEventListener("change", refresh);
  return () => media.removeEventListener("change", refresh);
}
const readSystem = () => window.matchMedia(query).matches;
export function useTheme(owner: string, loading: boolean) {
  const key = prefix + owner;
  const raw = useSyncExternalStore(
    subscribe,
    () => read(key),
    () => null,
  );
  const temporary = useSyncExternalStore(
    subscribe,
    () => memory.has(key),
    () => false,
  );
  const dark = useSyncExternalStore(watchSystem, readSystem, () => false);
  const preferences = useMemo(() => decode(raw), [raw]);
  const theme =
    preferences.mode === "system"
      ? dark
        ? "dark"
        : "light"
      : preferences.mode;
  const update = useCallback(
    (changes: Partial<Preferences>) => {
      const next = JSON.stringify({ ...decode(read(key)), ...changes });
      try {
        localStorage.setItem(key, next);
        memory.delete(key);
      } catch {
        memory.set(key, next);
      }
      window.dispatchEvent(new Event(eventName));
    },
    [key],
  );
  useLayoutEffect(() => {
    if (loading) return;
    const root = document.documentElement;
    root.classList.toggle("dark", theme === "dark");
    root.dataset.accent = preferences.accent;
    root.dataset.size = preferences.size;
    root.dataset.motion = preferences.motion;
    root.dataset.contrast = preferences.contrast ? "high" : "normal";
  }, [theme, preferences, loading]);
  return useMemo(
    () => ({ preferences, theme, update, temporary }),
    [preferences, theme, update, temporary],
  );
}
