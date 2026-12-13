"use client";

import { createContext, useCallback, useContext, useSyncExternalStore } from "react";

// FIX_FROM_FLAGS_1 Part 1 (flag 2, «Story is good but very narrow»): how a turn lays itself out where it is shown.
// `split` — two columns: the picture and the roll cards in the wide column, the prose beside them at its reading measure
// (Story from 1800 px, Classic from 2200 px); `pictureFirst` — one column with the turn's picture above the prose (Story
// on a narrower screen). Everywhere else a turn is as it was: the cards in their place in the told text, the picture after.
export type TurnLayout = { split: boolean; pictureFirst: boolean };
const DEFAULT_LAYOUT: TurnLayout = { split: false, pictureFirst: false };
const TurnLayoutContext = createContext<TurnLayout>(DEFAULT_LAYOUT);
export const TurnLayoutProvider = TurnLayoutContext.Provider;
export const useTurnLayout = () => useContext(TurnLayoutContext);

/** The window is at least `px` wide (the server and the first paint say no: the one-column layout, then the split). */
export function useMinWidth(px: number): boolean {
  const query = `(min-width: ${px}px)`;
  const subscribe = useCallback((changed: () => void) => {
    if (typeof window === "undefined" || !window.matchMedia) return () => {};
    const list = window.matchMedia(query);
    list.addEventListener("change", changed);
    return () => list.removeEventListener("change", changed);
  }, [query]);
  return useSyncExternalStore(subscribe, () => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(query).matches, () => false);
}

/** The widths the split starts at: Story's column beside the 360-480 px rail, Classic's column beside its side panel. */
export const STORY_SPLIT_FROM = 1800;
export const CLASSIC_SPLIT_FROM = 2200;
