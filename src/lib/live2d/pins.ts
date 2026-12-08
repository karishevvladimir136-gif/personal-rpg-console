// MAPS_2 Part 1 (PINS): the pins by the painting. The engine plans where every thing of a place stands (the sheet → the
// composition → the sketch's points, kept as the hotspots' records); the painter colours the sketch and sometimes moves a
// thing (the office pin in the canal, the stack pin on the viaduct: PLAY_2_FIX_LIST C, 22:53). After a painting lands, one
// cheap vision call (Haiku, the picture and a list) asks «where is <the thing>?» for each hotspot by its name and its record
// line, and answers a normalised point and a confidence. The answer is stored with the painting (its picture row, once per
// painting version; a repaint is a new row and asks again), and every view drawn over the painting reads its pins through
// it: the Map page's pins, the Scene tab's rings and tokens, the Story rail's thumbnail markers. A thing the pass cannot
// find (or finds without confidence) keeps its sketch point and is marked approximate in its card. The records themselves
// never move: the top-down (the Map tab) is the plan, drawn from the sketch's points, and an owner's own spot stays his.
// Pure: no network, no storage.
import type { Poi } from "./contracts.ts";
import type { PoiCandidate } from "./scene.ts";

/** The cheap vision model (the locator's): one call per painting. */
export const PINS_MODEL = "claude-haiku-5-5";
/** Below this the pass's answer is not trusted: the pin stays on its sketch point, «approx.». (The locator's line.) */
export const PIN_TRUSTED_AT = 0.6;
/** The picture row's review holds at most this much text (rpg_pictures picture.review). */
export const PIN_PASS_MAX_CHARS = 3600;

export type PinPoint = { key: string; x: number; y: number; confidence: number };
/** The pass over one painting: what was asked, what was found where, and what it cost. */
export type PinPass = {
  /** The painting (picture row) the pass looked at. */
  pictureId: string;
  model: string;
  at: string;
  /** The things the pass looked for and found (any confidence). */
  found: PinPoint[];
  /** The things the pass looked for and could not find. */
  missed: string[];
  costUsdMicros: number;
};

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const unit = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null);
const KEY = /^[a-z0-9][a-z0-9_-]{0,59}$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** What the pass looks for: the place's things and ways out (never a person: people are tokens, not painted). */
export function pinTargets(candidates: readonly PoiCandidate[]) {
  return candidates.filter((row) => row.kind !== "person").slice(0, 24);
}

/** The pass's request: the system words, the list (key — name: the record's line), the keys it may answer. */
export function pinsRequest(candidates: readonly PoiCandidate[], placeName: string) {
  const targets = pinTargets(candidates);
  const system = [
    "You find named things in a painting of one place in a role-playing game, so that a marker can be put on each. The painter was given a layout sketch and may have moved things; find each thing where the painting actually shows it.",
    "Reply with one JSON object only, no prose: {\"pins\":[{\"key\":\"...\",\"found\":true,\"x\":0.5,\"y\":0.5,\"confidence\":0.8}]}.",
    "One entry per key in the list. x, y: the centre of the thing as it stands in the painting, as fractions of the picture's width and height from the top-left (0..1); for a door, gate or way out, the centre of its opening. confidence: 0..1 — how sure you are that this is the named thing (below 0.4 when it is a guess).",
    "When the thing is not in the painting, answer {\"key\":\"...\",\"found\":false}. Never invent a key; never answer one thing for two keys unless the painting really shows them together.",
  ].join("\n");
  const lines = targets.map((row) => {
    const line = (row.description || row.note || "").replace(/\s+/g, " ").trim().slice(0, 160);
    return `${row.key} — ${row.label}${line && line !== row.label ? `: ${line}` : ""}`;
  });
  const text = [`The place: ${placeName}.`, "Where is each of these things in the painting?", ...lines].join("\n");
  return { system, text, keys: targets.map((row) => row.key) };
}

/** The pass's answer: a point for each found key of the list (a key once; anything else is dropped). */
export function parsePinsReply(text: string, keys: readonly string[]): { found: PinPoint[]; missed: string[] } {
  const allowed = new Set(keys);
  const found: PinPoint[] = [];
  const seen = new Set<string>();
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start >= 0 && end > start) {
    try {
      const raw = JSON.parse(text.slice(start, end + 1)) as { pins?: unknown; positions?: unknown };
      const rows = Array.isArray(raw.pins) ? raw.pins : Array.isArray(raw.positions) ? raw.positions : [];
      for (const row of rows) {
        if (!isRecord(row)) continue;
        const key = typeof row.key === "string" ? row.key : "";
        if (!allowed.has(key) || seen.has(key)) continue;
        seen.add(key);
        if (row.found === false) continue;
        const x = unit(row.x), y = unit(row.y);
        if (x === null || y === null) continue;
        found.push({ key, x: round(x, 3), y: round(y, 3), confidence: round(unit(row.confidence) ?? 0.5, 2) });
      }
    } catch { /* unreadable: nothing found */ }
  }
  const got = new Set(found.map((row) => row.key));
  return { found, missed: keys.filter((key) => !got.has(key)) };
}
const round = (v: number, digits: number) => Number(v.toFixed(digits));

/** The pass as it is stored on the painting's row: trimmed to the row's room (the least sure answers go first). */
export function pinPassOf(input: { pictureId: string; model: string; at: string; found: readonly PinPoint[]; missed: readonly string[]; costUsdMicros: number }): PinPass {
  const pass: PinPass = { pictureId: input.pictureId, model: input.model, at: input.at, found: [...input.found], missed: [...input.missed], costUsdMicros: Math.max(0, Math.round(input.costUsdMicros)) };
  const byConfidence = [...pass.found].sort((a, b) => a.confidence - b.confidence);
  while (JSON.stringify(pass).length > PIN_PASS_MAX_CHARS && (byConfidence.length || pass.missed.length)) {
    const drop = byConfidence.shift();
    if (drop) { pass.found = pass.found.filter((row) => row !== drop); pass.missed.push(drop.key); }
    else pass.missed.pop();
  }
  return pass;
}

/** A stored pass, read back (the picture row's review, on the server or in the browser); null when it is not one. */
export function parsePinPass(raw: unknown): PinPass | null {
  if (!isRecord(raw) || typeof raw.pictureId !== "string" || !UUID.test(raw.pictureId) || typeof raw.model !== "string" || typeof raw.at !== "string") return null;
  const found = (Array.isArray(raw.found) ? raw.found : []).flatMap((row): PinPoint[] => {
    if (!isRecord(row) || typeof row.key !== "string" || !KEY.test(row.key)) return [];
    const x = unit(row.x), y = unit(row.y), confidence = unit(row.confidence);
    return x === null || y === null || confidence === null ? [] : [{ key: row.key, x, y, confidence }];
  });
  const missed = (Array.isArray(raw.missed) ? raw.missed : []).filter((key): key is string => typeof key === "string" && KEY.test(key));
  const cost = typeof raw.costUsdMicros === "number" && Number.isFinite(raw.costUsdMicros) && raw.costUsdMicros >= 0 ? Math.round(raw.costUsdMicros) : 0;
  return { pictureId: raw.pictureId, model: raw.model.slice(0, 80), at: raw.at.slice(0, 40), found, missed, costUsdMicros: cost };
}

export type PinOutcome = "moved" | "kept" | "approx" | "owner" | "person";
/**
 * The hotspots as they stand on the painting: each thing the pass found with confidence moves to where the painting shows
 * it; one it could not find (or found unsure, or never looked for) keeps its sketch point and is «approx.»; a person (a
 * token, never painted) moves with the thing they stand at; a spot the owner set stays where he set it. The input is the
 * records (the sketch's points); the output is for the views over the painting only.
 */
export function pinnedPois<T extends Pick<Poi, "key" | "kind" | "x" | "y" | "approximate" | "confidence" | "source">>(
  pois: readonly T[], pass: PinPass | null, standsAt: Readonly<Record<string, string | null>> = {},
): { pois: T[]; outcome: Record<string, PinOutcome> } {
  const outcome: Record<string, PinOutcome> = {};
  if (!pass) return { pois: [...pois], outcome };
  const found = new Map(pass.found.map((row) => [row.key, row]));
  const sketch = new Map(pois.map((row) => [row.key, row]));
  const moved = new Map<string, { dx: number; dy: number }>();
  const clamp = (v: number) => round(Math.min(0.98, Math.max(0.02, v)), 3);
  const things = pois.map((poi): T => {
    if (poi.kind === "person") return poi;
    if (poi.source === "owner") { outcome[poi.key] = "owner"; return poi; }
    if (poi.x === null || poi.y === null) return poi;
    const hit = found.get(poi.key);
    if (hit && hit.confidence >= PIN_TRUSTED_AT) {
      const near = Math.hypot(hit.x - poi.x, hit.y - poi.y) < 0.02;
      outcome[poi.key] = near ? "kept" : "moved";
      moved.set(poi.key, { dx: hit.x - poi.x, dy: hit.y - poi.y });
      return { ...poi, x: hit.x, y: hit.y, confidence: hit.confidence, approximate: false, source: "locator" };
    }
    outcome[poi.key] = "approx";
    return { ...poi, confidence: hit?.confidence ?? null, approximate: true };
  });
  const out = things.map((poi): T => {
    if (poi.kind !== "person" || poi.x === null || poi.y === null) return poi;
    outcome[poi.key] = "person";
    const thing = standsAt[poi.key];
    const shift = thing ? moved.get(thing) : undefined;
    if (!shift || !sketch.get(thing!)) return poi;
    return { ...poi, x: clamp(poi.x + shift.dx), y: clamp(poi.y + shift.dy) };
  });
  return { pois: out, outcome };
}

/** The counts the report and the checks read. */
export function pinCounts(outcome: Readonly<Record<string, PinOutcome>>) {
  const values = Object.values(outcome);
  return { moved: values.filter((v) => v === "moved").length, kept: values.filter((v) => v === "kept").length, approx: values.filter((v) => v === "approx").length, owner: values.filter((v) => v === "owner").length };
}

/** Who stands at which thing, from the sheet (a person's hotspot key → the thing's key), as poiCandidates names them. */
export function standsAtOf(candidates: readonly Pick<PoiCandidate, "key" | "kind" | "at">[]): Record<string, string | null> {
  return Object.fromEntries(candidates.filter((row) => row.kind === "person").map((row) => [row.key, row.at]));
}
