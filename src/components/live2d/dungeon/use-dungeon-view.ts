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
