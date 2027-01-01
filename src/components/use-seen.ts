"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const subscribe = (listener: () => void) => { listeners.add(listener); return () => { listeners.delete(listener); }; };

function read(key: string): boolean {
  try {
    return localStorage.getItem(key) !== null;
  } catch {
    return true; // a browser that saves nothing would show the guide every time
  }
}

/** If this browser has already shown something once. It is "seen" until the page has loaded, so nothing flashes. */
export function useSeen(key: string): [boolean, (seen: boolean) => void] {
  const seen = useSyncExternalStore(subscribe, () => read(key), () => true);
  return [seen, (next) => {
    try {
      if (next) localStorage.setItem(key, "seen");
      else localStorage.removeItem(key);
    } catch { /* nothing to remember */ }
    listeners.forEach((listener) => listener());
  }];
}
