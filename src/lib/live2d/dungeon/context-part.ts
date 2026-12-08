// DUNGEON_1 Part 2: the dungeon's few lines in the DM's context. Empty unless the party stands on a level (or has just
// gone down a level's way to a place that has no graph yet: then the lean "lay the graph" notes). Measured words only.
import { dungeonBlock } from "./words.ts";
import { emptyLevel } from "./level.ts";
import type { DungeonBase } from "./tool.ts";

type Source = {
  dungeon?: DungeonBase | null;
  snapshot: { publicState: { current_location_id: string | null }; locations: readonly { id: string; name: string; detail?: { parentId?: string } | null }[];
    settings: { values: { language?: string } } };
};

export function dungeonPart(source: Source): { text: string; dropped: string[]; used: number } {
  const here = source.snapshot.publicState.current_location_id;
  if (!source.dungeon || !here) return { text: "", dropped: [], used: 0 };
  const language = source.snapshot.settings.values.language === "ru" ? "ru" : "en";
  const level = source.dungeon.levels.find((row) => row.locationId === here);
  if (level) {
    const text = dungeonBlock(level, source.dungeon.explorations.find((row) => row.locationId === here) ?? null, language);
    return { text, dropped: [], used: Math.ceil(text.length / 4) };
  }
  const place = source.snapshot.locations.find((row) => row.id === here);
  // Only the place a level's way down leads to is the next level; any other place under a level is just a place.
  const above = place?.detail?.parentId ? source.dungeon.levels.find((row) => row.locationId === place.detail!.parentId
    && row.exits.some((exit) => exit.direction === "down" && exit.toLocationId === here)) : null;
  if (!place || !above) return { text: "", dropped: [], used: 0 };
  const text = dungeonBlock(emptyLevel({ locationId: here, parentLocationId: above.locationId, name: place.name, depth: above.depth + 1 }), null, language);
  return { text, dropped: [], used: Math.ceil(text.length / 4) };
}
