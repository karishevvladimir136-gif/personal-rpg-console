// DUNGEON_1: the stored rows (rpg_dungeon 'read') and the save payload ('turn.save'). Pure, so the PGlite tests and
// the server store share one shape. Row revisions are the store's (one per save), separate from a level's own
// revision counter inside the document.
import { parseLevel, type Level } from "./level.ts";
import { parseExploration, type Exploration } from "./explore.ts";
import type { DungeonBase } from "./tool.ts";

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

export type DungeonRecords = {
  levels: { locationId: string; revision: number; level: Level }[];
  explorations: { locationId: string; revision: number; exploration: Exploration }[];
};

export function parseDungeonRecords(raw: unknown): DungeonRecords | null {
  if (!isRecord(raw) || !Array.isArray(raw.levels) || !Array.isArray(raw.explorations)) return null;
  const levels: DungeonRecords["levels"] = [];
  for (const row of raw.levels) {
    const level = isRecord(row) ? parseLevel(row.level) : null;
    if (isRecord(row) && level && typeof row.revision === "number") levels.push({ locationId: level.locationId, revision: row.revision, level });
  }
  const explorations: DungeonRecords["explorations"] = [];
  for (const row of raw.explorations) {
    const exploration = isRecord(row) ? parseExploration(row.exploration) : null;
    if (isRecord(row) && exploration && typeof row.revision === "number") explorations.push({ locationId: exploration.locationId, revision: row.revision, exploration });
  }
  return { levels, explorations };
}

export const emptyRecords = (): DungeonRecords => ({ levels: [], explorations: [] });
/** What a turn starts from: the documents, with the row revisions the save names. */
export const baseOf = (records: DungeonRecords): DungeonBase => ({
  levels: records.levels.map((row) => row.level), explorations: records.explorations.map((row) => row.exploration),
  revisions: { levels: Object.fromEntries(records.levels.map((row) => [row.locationId, row.revision])), explorations: Object.fromEntries(records.explorations.map((row) => [row.locationId, row.revision])) },
});

/** The save: each changed document with the row revision the turn read (null: a new row). */
export function savePayload(operationId: string, before: DungeonBase | null, after: DungeonBase) {
  const revisions = before?.revisions ?? { levels: {}, explorations: {} };
  return {
    operationId,
    levels: after.levels.map((level) => ({ locationId: level.locationId, expectedRevision: revisions.levels[level.locationId] ?? null, level })),
    explorations: after.explorations.map((exploration) => ({ locationId: exploration.locationId, expectedRevision: revisions.explorations[exploration.locationId] ?? null, exploration })),
  };
}
