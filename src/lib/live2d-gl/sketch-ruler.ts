// ENGINE_2D_3A Part 1: the ruler — a coordinate check, not a search. The sketch puts
// every thing at a point known by construction; the ruler asks a vision model, per
// thing, «at this point of the picture — is there <the thing>? yes / no / something
// else», showing it the whole picture and a square crop centred on the point. A «no»
// is a loss; «something else» is kept with what the model saw. On a «yes» the model
// says where in the crop the thing's centre is, so the ruler also gives a displacement
// (in % of the picture, the same measure as ENGINE_2D_2's search check: the distance
// between two points given as fractions of width and height, × 100).
// Pure: the request's words, the crop rectangles, the reply's parser, the summary.
// The paid call and the crops' pixels are the session's scripts' (scripts/engine).

/** A thing the ruler asks about: where the sketch put it (0..1 of the picture), its silhouette word, its name, what it is. */
export type RulerThing = { key: string; x: number; y: number; shape: string | null; label: string; description: string; kind?: string };
export type RulerAnswer = "yes" | "no" | "other";
export type RulerItem = { key: string; answer: RulerAnswer; saw: string; cx: number | null; cy: number | null };
export type RulerRow = RulerItem & { point: { x: number; y: number }; displacement: number };

/** The crop: a square of this many art pixels of the 320 × 192 sketch around the point (15 % of the width). */
export const RULER_CROP_ART = 48;
export const ART_WIDTH = 320, ART_HEIGHT = 192;

/** The crop's rectangle in the picture's pixels: a square centred on the point (at an edge it reaches past the picture;
 * the part outside is filled dark, so the point is always the crop's centre). */
export function rulerCrop(point: { x: number; y: number }, width: number, height: number, cropArt = RULER_CROP_ART) {
  const side = Math.round((cropArt / ART_WIDTH) * width);
  return { left: Math.round(point.x * width - side / 2), top: Math.round(point.y * height - side / 2), side };
}
/** A point in the crop (0..1 from its top-left) back to the picture (0..1). */
export function cropToPicture(crop: { left: number; top: number; side: number }, width: number, height: number, cx: number, cy: number) {
  return { x: (crop.left + cx * crop.side) / width, y: (crop.top + cy * crop.side) / height };
}

/** The words of one point: the outline word first, then the name and what it is («is there a <shape word> <label>»). A way
 * in or out without an outline word has no thing of its own: the sketch marks it with a marker stone on a patch of path (open
 * land) or an opening in a wall. */
export function thingWords(row: RulerThing) {
  const what = `${row.label}${row.description ? `: ${row.description}` : ""}`;
  if (row.shape) return `a ${row.shape} — ${what}`;
  if (row.kind === "entrance" || row.kind === "exit") return `a way in or out (a marker stone on a patch of path — on the far horizon, at a side or at the front — or an opening, gate, door or path) — ${what}`;
  return what;
}

/** The request: the whole picture is image 1, then one crop per thing, in order. */
export function rulerRequest(input: { place: string; map: boolean; things: readonly RulerThing[] }) {
  const system = [
    `You check a ${input.map ? "map seen from above" : "picture of one place"} for an illustrated role-playing game, point by point. Be literal.`,
    "Image 1 is the whole picture. Each later image is a square crop of it, centred exactly on one point; the point is the crop's centre (a crop at the picture's edge is filled black beyond it).",
    "For each point you are told which thing should be there: first its outline word (what it looks like: a door, a crate, a tower, a cart), then its name and what it is. On a flat sketch the outline alone is enough. Answer:",
    "- \"yes\": that thing is drawn at the point or touching it (the crop shows it at or near its centre) — however it is drawn: painted, a flat sketch shape, a small map landmark, or a map mark (a glyph) standing for that place;",
    "  judge the kind of thing and where it is, not its detail or number: one rock drawn for «boulders», a few posts for «stakes», a plain mark for a place, or a thing partly covered by another thing all count as yes;",
    "- \"no\": nothing at the point could be that thing (empty ground, sky, wall, water, or only background);",
    "- \"other\": only when a player pointing at the point would name a different kind of thing (a cart where a well should be, a house where a bridge should be); say in a few words what you see.",
    "Outline words are loose classes: «stone» is any rock, boulder, heap or mound of stone; «wall» any wall, fence or shed side; «post» any pole, stake or signpost. A marker stone on a patch of path, or a path or opening, is a way in or out wherever it stands.",
    "On \"yes\", give cx, cy: the centre of that thing within the crop, as fractions of the crop from its top-left (0..1). Otherwise null.",
    "Reply with one JSON object only, no prose:",
    "{\"items\":[{\"key\":\"...\",\"answer\":\"yes\",\"saw\":\"a few words\",\"cx\":0.5,\"cy\":0.5}]}",
    "One entry per point, in the order given, with the key given.",
  ].join("\n");
  const text = [
    `The ${input.map ? "map" : "place"}: ${input.place}.`,
    "The points (image number — key — the thing that should be there):",
    ...input.things.map((row, i) => `${i + 2} — ${row.key} — ${thingWords(row)}`),
  ].join("\n");
  return { system, text, keys: input.things.map((row) => row.key) };
}

/** The last JSON object of a reply (the model may reason in prose before it). */
function lastJsonObject(text: string): Record<string, unknown> | null {
  const end = text.lastIndexOf("}");
  if (end < 0) return null;
  for (let start = text.lastIndexOf("{", end); start >= 0; start = text.lastIndexOf("{", start - 1)) {
    try {
      const value = JSON.parse(text.slice(start, end + 1));
      if (value && typeof value === "object" && !Array.isArray(value) && "items" in value) return value as Record<string, unknown>;
    } catch { /* an inner brace: widen */ }
    if (start === 0) break;
  }
  return null;
}
const unit = (value: unknown) => (typeof value === "number" && Number.isFinite(value) ? Math.min(1, Math.max(0, value)) : null);

/** The reply, one item per key asked (a key the reply leaves out, or an answer outside the three, is a «no»). */
export function parseRulerReply(text: string, keys: readonly string[]): RulerItem[] | null {
  const raw = lastJsonObject(text);
  if (!raw || !Array.isArray(raw.items)) return null;
  const byKey = new Map<string, Record<string, unknown>>();
  for (const row of raw.items) if (row && typeof row === "object" && typeof (row as Record<string, unknown>).key === "string") byKey.set(String((row as Record<string, unknown>).key), row as Record<string, unknown>);
  return keys.map((key) => {
    const row = byKey.get(key);
    const said = String(row?.answer ?? "").trim().toLowerCase();
    const answer: RulerAnswer = said === "yes" ? "yes" : said === "other" || said === "something else" ? "other" : "no";
    const cx = answer === "yes" ? unit(row?.cx) : null, cy = answer === "yes" ? unit(row?.cy) : null;
    return { key, answer, saw: typeof row?.saw === "string" ? row.saw.slice(0, 200) : "", cx, cy };
  });
}

const round1 = (value: number) => Math.round(value * 10) / 10;
/** Each item with its displacement: a «yes» — from the point to the thing's centre the model gave (the crop's centre when
 * it gave none); a «no» — 100 (lost); «other» — 100 too, kept apart in the summary. */
export function rulerRows(items: readonly RulerItem[], things: readonly RulerThing[], width: number, height: number): RulerRow[] {
  return items.map((item) => {
    const thing = things.find((row) => row.key === item.key)!;
    const point = { x: thing.x, y: thing.y };
    if (item.answer !== "yes") return { ...item, point, displacement: 100 };
    const crop = rulerCrop(point, width, height);
    const at = cropToPicture(crop, width, height, item.cx ?? 0.5, item.cy ?? 0.5);
    return { ...item, point, displacement: round1(Math.hypot(at.x - point.x, at.y - point.y) * 100) };
  });
}

/** max / median displacement, things lost («no»), things seen as something else. */
export function rulerSummary(rows: readonly Pick<RulerRow, "answer" | "displacement">[]) {
  const values = rows.map((row) => row.displacement).sort((a, b) => a - b);
  return {
    n: rows.length,
    found: rows.filter((row) => row.answer === "yes").length,
    lost: rows.filter((row) => row.answer === "no").length,
    other: rows.filter((row) => row.answer === "other").length,
    max: values.length ? values[values.length - 1] : null,
    median: values.length ? values[Math.floor(values.length / 2)] : null,
  };
}
