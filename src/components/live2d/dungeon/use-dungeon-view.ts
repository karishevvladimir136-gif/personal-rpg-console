"use client";

// DUNGEON_1 Part 1: the party's dungeon view for the place they stand on, re-read after every committed turn.
import { useEffect, useState } from "react";
import type { DungeonLevelsView } from "@/lib/live2d/dungeon/view";

const EMPTY: DungeonLevelsView = { here: null, levels: [] };

export function useDungeonView(campaignId: string, locationId: string | null, language: "ru" | "en", turnKey: string | null): DungeonLevelsView {
  const [value, setValue] = useState<DungeonLevelsView>(EMPTY);
  useEffect(() => {
    let alive = true;
    const query = new URLSearchParams({ lang: language, ...(locationId ? { location: locationId } : {}) });
    fetch(`/api/campaigns/${encodeURIComponent(campaignId)}/dungeon?${query}`, { cache: "no-store" })
      .then((response) => (response.ok ? response.json() : EMPTY))
      .then((body: DungeonLevelsView) => { if (alive) setValue(body && Array.isArray(body.levels) ? body : EMPTY); })
      .catch(() => { if (alive) setValue(EMPTY); });
    return () => { alive = false; };
  }, [campaignId, locationId, language, turnKey]);
  return value;
}

/** DUNGEON_1 Part 3: the level's painting, cut on the server to the cells the party knows (204: none — the map stays
 * drawn in ink). After each turn on a level the server is asked once to paint the current sketch (opt-in there: off,
 * it answers at once and spends nothing); a fresh painting is picked up when it lands. */
export function useDungeonPainting(campaignId: string, locationId: string | null, turnKey: string | null): (view: { locationId: string }) => string | null {
  const [landed, setLanded] = useState(0);
  useEffect(() => {
    if (!locationId) return;
    let alive = true;
    const query = new URLSearchParams({ location: locationId });
    fetch(`/api/campaigns/${encodeURIComponent(campaignId)}/dungeon/painting?${query}`, { method: "POST", cache: "no-store" })
      .then((response) => (response.ok ? response.json() : null))
      .then((body: { status?: string } | null) => { if (alive && body?.status === "painted") setLanded((n) => n + 1); })
      .catch(() => undefined);
    return () => { alive = false; };
  }, [campaignId, locationId, turnKey]);
  return (view) => `/api/campaigns/${encodeURIComponent(campaignId)}/dungeon/painting?${new URLSearchParams({ location: view.locationId, v: `${turnKey ?? ""}.${landed}` })}`;
}
