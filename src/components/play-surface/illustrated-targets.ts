import type { EngineSceneState } from "../../lib/live2d/engine/scene-state.ts";
import type { PlaceToken } from "../../lib/live2d-gl/place-top-down.ts";
import type { PlaceThing } from "../../lib/live2d-gl/sight-things.ts";
import { lightBearer } from "../../lib/gameplay/things-in-sight.ts";
import { cssToPlace, type RectLayout } from "../../lib/live2d-gl/view.ts";

type Point = { x: number; y: number };
export type LocalPin = Point & { url: string; key: string };
export type StageTarget = {
  key: string;
  label: string;
  note: string;
  token: PlaceToken | null;
  point: Point | null;
  lit: boolean;
  /** A carried light focuses its bearer without duplicating the actor hit box. */
  bearerKey?: string;
  heard: PlaceThing["heard"];
  source: "pin" | "local" | "actor" | "unlocated" | "observation";
};

function valid(p: Point): boolean {
  return Number.isFinite(p.x) && p.x >= 0 && p.x <= 1 && Number.isFinite(p.y) && p.y >= 0 && p.y <= 1;
}

/** An alignment changes the current illustration only. Do not clamp clicks in the letterbox to an edge. */
export function pinFromClick(rect: RectLayout, left: number, top: number, url: string, key: string): LocalPin | null {
  const { u: x, v: y } = cssToPlace(rect, left, top);
  return valid({ x, y }) ? { url, key, x, y } : null;
}

/**
 * Input is the already public scene. Never iterate private sheet features to discover targets.
 * The plan owns cells. Only picture-specific results (or a local correction) can locate
 * an object on the painting. An actor is the exception, because we draw the actor ourselves.
 */
export function stageTargets(input: {
  state: Pick<EngineSceneState, "hotspots" | "features" | "picture">;
  tokens: readonly PlaceToken[];
  things?: readonly PlaceThing[];
  pinsChecked?: boolean;
  exactKeys?: readonly string[];
  local?: readonly LocalPin[];
}): StageTarget[] {
  const { state, tokens, things, pinsChecked, exactKeys, local } = input;
  const features = new Map(state.features.map((feature) => [feature.key, feature]));
  const url = state.picture?.url;
  const results = new Map<string, StageTarget>();
  for (const spot of state.hotspots) {
    const feature = features.get(spot.key);
    const marked = local?.find((p) => p.url === url && p.key === spot.key && valid(p));
    const trusted = exactKeys?.includes(spot.key) || feature?.placedBy === "ruler" ||
      (pinsChecked && !spot.approximate && feature?.placedBy !== "sheet");
    const point = !url ? null : marked ? { x: marked.x, y: marked.y }
      : trusted && valid(spot) ? { x: spot.x, y: spot.y } : null;
    results.set(spot.key, {
      key: spot.key, label: spot.label, note: spot.note, point, token: null, heard: null,
      source: marked ? "local" : point ? "pin" : "unlocated",
      lit: !!point && (feature?.state === "lit" || feature?.state === "burning"),
    });
  }
  const tokenKey = (token: PlaceToken) => token.hotspot ?? token.entityId ?? token.ref;
  for (const token of tokens) {
    const key = tokenKey(token);
    const row = results.get(key);
    results.set(key, {
      key, label: token.name, note: row?.note ?? "", token, point: url && valid(token.point) ? token.point : null,
      lit: false, heard: null, source: "actor",
    });
  }
  // Bearings refer to the plan. A sound gets its compass direction, never a body on the illustration.
  for (const thing of things ?? []) {
    if (results.has(thing.key)) continue;
    // Recompute from this turn only. A plan bearing never becomes a point on the painting.
    const token = thing.kind === "light" && thing.carriedBy ? lightBearer(tokens, thing.carriedBy) : null;
    const target = token?.entityId ? results.get(tokenKey(token)) : null;
    const bearer = target?.point && target.token === token ? target : null;
    if (bearer) {
      bearer.lit = true;
      bearer.note = [bearer.note, thing.name].filter(Boolean).join(" · ");
    }
    results.set(thing.key, {
      key: thing.key, label: thing.name, note: bearer?.label ?? "", token: null, point: null,
      ...(bearer ? { bearerKey: bearer.key } : {}),
      lit: thing.kind === "light", heard: thing.heard, source: "observation",
    });
  }
  return Array.from(results.values());
}

/** A repeated aim at the same overlap cycles through it. Keyboard and list users can select each independently. */
export function targetAt(boxes: readonly { key: string; left: number; top: number; width: number; height: number }[],
  x: number, y: number, selected: string | null): string | null {
  const hits = boxes.filter((r) => x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height);
  if (!hits.length) return null;
  const index = hits.findIndex((r) => r.key === selected);
  if (index >= 0) return hits[(index + 1) % hits.length].key;
  const distance = (r: typeof hits[number]) => Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
  return hits.sort((a, b) => distance(a) - distance(b))[0].key;
}

/** Only the coordinates and a public key are kept in the tab. A restored timeline or new painting has its own scope. */
export function pinScope(campaign: string, timeline: string, epoch: number, place: string, painting: string) {
  return JSON.stringify(["rpg-alignment-v1", campaign, timeline, epoch, place, painting]);
}

export function storedPins(raw: string | null, url: string): LocalPin[] {
  try {
    const rows: unknown = JSON.parse(raw ?? "[]");
    if (!url || !Array.isArray(rows)) return [];
    return rows.slice(-80).filter((row) => row && valid(row) && typeof row.key === "string" && row.key.length > 0 && row.key.length <= 256)
      .map(({ x, y, key }) => ({ x, y, key, url }));
  } catch { return []; }
}

export function encodePins(pins: readonly LocalPin[], url: string) {
  return JSON.stringify(pins.filter((row) => row.url === url).slice(-80).map(({ key, x, y }) => ({ key, x, y })));
}
