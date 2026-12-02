// ENGINE_2D_3A: the scene sheets the painter and the ruler read, by sketch id — the Greywater places (ENGINE_2D_2's
// synthetic fixture) and, from Part 3, the fresh campaign's places (`coast-<place>`). Synthetic records only.
import { GREYWATER, GREYWATER_IDS, greywaterPrep, greywaterSheet, greywaterSnapshot } from "../../src/lib/ui/preview/greywater-fixture.ts";

export const GREYWATER_PLACES = ["mine", "village", "road", "inn", "hall"];

/** { sheet, name, summary, never } of a scene sketch id. */
export function sheetOf(id) {
  if (GREYWATER_PLACES.includes(id)) {
    const sheet = greywaterSheet(id, "en", "day", "clear");
    const name = greywaterSnapshot("en").locations.find((row) => row.id === GREYWATER_IDS[id]).name;
    return { sheet, name, summary: GREYWATER[id].summary[1], never: GREYWATER[id].never.map((row) => row[1]) };
  }
  throw new Error(`no sheet for ${id}`);
}

/** A map's look words per place (the prep's `look`), by location id. */
export function looksOf(mapId) {
  if (["region", "town-reach", "town-greywater"].includes(mapId)) return Object.fromEntries(greywaterPrep("en").places.map((row) => [row.locationId, row.look]));
  return {};
}
