// ENGINE_2D_3A: the scene sheets the painter and the ruler read, by sketch id — the Greywater places (ENGINE_2D_2's
// synthetic fixture) and, from Part 3, the fresh campaign's places (`coast-<place>`). Synthetic records only.
import { GREYWATER, GREYWATER_IDS, greywaterPrep, greywaterSheet, greywaterSnapshot } from "../../src/lib/ui/preview/greywater-fixture.ts";
import { COAST, COAST_IDS, coastPrep, coastSheet, coastSnapshot } from "../../src/lib/ui/preview/coast-fixture.ts";

export const GREYWATER_PLACES = ["mine", "village", "road", "inn", "hall"];

/** { sheet, name, summary, never } of a scene sketch id. */
export function sheetOf(id) {
  if (GREYWATER_PLACES.includes(id)) {
    const sheet = greywaterSheet(id, "en", "day", "clear");
    const name = greywaterSnapshot("en").locations.find((row) => row.id === GREYWATER_IDS[id]).name;
    return { sheet, name, summary: GREYWATER[id].summary[1], never: GREYWATER[id].never.map((row) => row[1]) };
  }
  if (id.startsWith("coast-") && COAST[id.slice(6)]) {
    const place = id.slice(6), sheet = coastSheet(place, "en");
    const name = coastSnapshot("en").locations.find((row) => row.id === COAST_IDS[place]).name;
    return { sheet, name, summary: COAST[place].summary[1], never: COAST[place].never.map((row) => row[1]) };
  }
  throw new Error(`no sheet for ${id}`);
}

/** A map's look words per place (the prep's `look`), by location id. */
export function looksOf(mapId) {
  if (["region", "town-reach", "town-greywater"].includes(mapId)) return Object.fromEntries(greywaterPrep("en").places.map((row) => [row.locationId, row.look]));
  if (mapId.startsWith("coast-")) return Object.fromEntries(coastPrep("en").places.map((row) => [row.locationId, row.look]));
  return {};
}
