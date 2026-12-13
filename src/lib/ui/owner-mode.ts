"use client";

// FIX_FROM_FLAGS_1 Part 3 (flag 10): «owner mode» — the owner's corrections on the play screen (a roll card's «Void this
// roll»). A setting of this device, off by default, switched on the «For the owner» page; nothing here is on record.
import { useCallback, useSyncExternalStore } from "react";

export const OWNER_MODE_KEY = "rpg-owner-mode-v1";
const CHANGED = "rpg-owner-mode-changed";

function read(): boolean {
  try { return typeof window !== "undefined" && window.localStorage.getItem(OWNER_MODE_KEY) === "1"; } catch { return false; }
}

export function useOwnerMode(): { on: boolean; set: (next: boolean) => void } {
  const subscribe = useCallback((changed: () => void) => {
    if (typeof window === "undefined") return () => {};
    window.addEventListener(CHANGED, changed);
    window.addEventListener("storage", changed);
    return () => { window.removeEventListener(CHANGED, changed); window.removeEventListener("storage", changed); };
  }, []);
  const on = useSyncExternalStore(subscribe, read, () => false);
  const set = useCallback((next: boolean) => {
    try { window.localStorage.setItem(OWNER_MODE_KEY, next ? "1" : "0"); } catch { /* this page only */ }
    window.dispatchEvent(new Event(CHANGED));
  }, []);
  return { on, set };
}
