"use client";

import { useCallback, useSyncExternalStore } from "react";

// MERGE_PLAY_2 contract 4 (amendments 4.1, 5, 7): the play surface's per-campaign preferences, kept on this device —
// the grade's pull strength (0–1, default 0.6), «Show all hotspots», the word count past which a reply opens the page
// (N = 180; 0 = never), and the layout slider's position (2D / hybrid / classic / story). Nothing here is on record: these are
// how this device shows the records, never what the records say. The pure parsers are tested in
// tests/merge-play-2-surface.test.mjs.

export const DEFAULT_GRADE_STRENGTH = 0.6;
export const DEFAULT_BIG_REPLY_WORDS = 180;
export type WorldStylePrefs = { gradeStrength: number; showAllHotspots: boolean; bigReplyWords: number };
export const DEFAULT_WORLD_STYLE_PREFS: WorldStylePrefs = { gradeStrength: DEFAULT_GRADE_STRENGTH, showAllHotspots: false, bigReplyWords: DEFAULT_BIG_REPLY_WORDS };

export const worldStyleKey = (campaignId: string) => `rpg-world-style-v1:${campaignId}`;
export const surfaceLayoutKey = (campaignId: string) => `rpg-surface-layout-v1:${campaignId}`;
/** TWO_HANDS_1's device-wide «Text only» switch: read once as the classic position when a campaign has none of its own. */
export const LEGACY_TEXT_ONLY_KEY = "rpg-surface-text-only-v1";

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));

/** The stored preferences, or the defaults for anything missing or malformed. */
export function parseWorldStylePrefs(raw: string | null | undefined): WorldStylePrefs {
  let value: unknown = null;
  try { value = raw ? JSON.parse(raw) : null; } catch { value = null; }
  const row = value && typeof value === "object" ? (value as Record<string, unknown>) : {};
  const strength = typeof row.gradeStrength === "number" && Number.isFinite(row.gradeStrength) ? clamp01(Math.round(row.gradeStrength * 100) / 100) : DEFAULT_GRADE_STRENGTH;
  const words = typeof row.bigReplyWords === "number" && Number.isFinite(row.bigReplyWords) ? Math.min(2000, Math.max(0, Math.round(row.bigReplyWords))) : DEFAULT_BIG_REPLY_WORDS;
  return { gradeStrength: strength, showAllHotspots: row.showAllHotspots === true, bigReplyWords: words };
}

/** Amendment 7 / TWO_HANDS §6 item 4: the layout slider's positions — the picture's share and the ribbon's. Classic is
 * the play screen as it was (the picture's share 0: the classic screen is mounted instead of the surface).
 * VIEWS_1 Part 5: «Story», an experiment — the story column in the middle (the ribbon's share), a rail at the right with
 * its own scroll (the place from above, the scene's thumbnail, the party's cards; the picture's share, 25 %). */
export type SurfaceLayout = "2d" | "hybrid" | "classic" | "story";
export const SURFACE_LAYOUTS: readonly SurfaceLayout[] = ["2d", "hybrid", "classic", "story"];
export const LAYOUT_SPLIT: Readonly<Record<SurfaceLayout, { picture: number; ribbon: number }>> = {
  "2d": { picture: 70, ribbon: 30 },
  hybrid: { picture: 50, ribbon: 50 },
  classic: { picture: 0, ribbon: 100 },
  story: { picture: 25, ribbon: 75 },
};

/** The campaign's stored position; with none, the device's old «Text only» switch means classic; else 2D (the default). */
export function parseLayout(raw: string | null | undefined, legacyTextOnly: string | null | undefined = null): SurfaceLayout {
  if (raw === "2d" || raw === "hybrid" || raw === "classic" || raw === "story") return raw;
  return legacyTextOnly === "1" ? "classic" : "2d";
}

/** The slider's grid columns for a surface position (classic has no surface). Story: the story column first (it takes
 * what is left and centres its reading measure in it), the rail after it, 360 px (play-surface.module.css reads the
 * same width to centre the story). */
export function layoutColumns(layout: SurfaceLayout): string {
  if (layout === "story") return "minmax(0, 1fr) 360px";
  const split = LAYOUT_SPLIT[layout];
  return split.picture ? `minmax(0, ${split.picture}fr) minmax(320px, ${split.ribbon}fr)` : "minmax(0, 1fr)";
}

// ---- the device store: localStorage read through useSyncExternalStore (no state copied into effects) ----

const CHANGED = "rpg-surface-prefs-changed";
/** A value written while storage is unavailable still holds for this page. */
const memory = new Map<string, string>();
function read(key: string): string | null {
  try { return typeof window === "undefined" ? null : window.localStorage.getItem(key); } catch { return null; }
}
function write(key: string, value: string) {
  try { window.localStorage.setItem(key, value); } catch { /* the choice lasts this page only */ }
  memory.set(key, value);
  window.dispatchEvent(new CustomEvent(CHANGED, { detail: key }));
}
function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGED, onChange);
  return () => { window.removeEventListener("storage", onChange); window.removeEventListener(CHANGED, onChange); };
}
const useStored = (key: string) => useSyncExternalStore(subscribe, () => read(key) ?? memory.get(key) ?? null, () => null);

/** Contract 4: the campaign's world-style preferences on this device, with their setters. */
export function useWorldStylePrefs(campaignId: string) {
  const key = worldStyleKey(campaignId);
  const prefs = parseWorldStylePrefs(useStored(key));
  const update = useCallback((patch: Partial<WorldStylePrefs>) => {
    write(key, JSON.stringify({ ...parseWorldStylePrefs(read(key) ?? memory.get(key) ?? null), ...patch }));
  }, [key]);
  const setGradeStrength = useCallback((value: number) => update({ gradeStrength: clamp01(Math.round(value * 100) / 100) }), [update]);
  const setShowAllHotspots = useCallback((value: boolean) => update({ showAllHotspots: value }), [update]);
  const setBigReplyWords = useCallback((value: number) => update({ bigReplyWords: Math.min(2000, Math.max(0, Math.round(value))) }), [update]);
  return { ...prefs, setGradeStrength, setShowAllHotspots, setBigReplyWords };
}

/** Amendment 7: the layout slider's position for this campaign on this device. */
export function useSurfaceLayout(campaignId: string) {
  const key = surfaceLayoutKey(campaignId);
  const layout = parseLayout(useStored(key), useStored(LEGACY_TEXT_ONLY_KEY));
  const setLayout = useCallback((next: SurfaceLayout) => write(key, next), [key]);
  return { layout, setLayout };
}
