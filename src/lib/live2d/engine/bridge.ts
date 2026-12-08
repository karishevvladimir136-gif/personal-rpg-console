// ENGINE_2D_0: the page ⇄ renderer contract. State in, intents out — the same
// for an engine running in an iframe (Godot, Summer: window.postMessage with a
// JSON string, same origin only) and for our in-page WebGL2 renderer (a direct
// call). The page accepts an intent only when it is one of the legal moves of
// the state it sent: a renderer can show and pick, never invent.
import type { EngineBattleState } from "./battle-state.ts";
import type { EngineRegionState } from "./region-state.ts";
import { sceneIntents, type EngineSceneState } from "./scene-state.ts";
import { addressIntent } from "./cell-address.ts";

export const ENGINE_CHANNEL = "rpg-live2d-engine";
/** ENGINE_2D_1: every screen's state goes through the same bridge; `kind` tells them apart. */
export type EngineState = EngineBattleState | EngineSceneState | EngineRegionState;
export type PageToEngine = { channel: typeof ENGINE_CHANNEL; type: "state"; state: EngineState };
export type EngineToPage =
  | { channel: typeof ENGINE_CHANNEL; type: "ready"; renderer: string }
  | { channel: typeof ENGINE_CHANNEL; type: "drawn"; key: string; tokens: number; reach: number }
  | { channel: typeof ENGINE_CHANNEL; type: "intent"; key: string; text: string };

export const stateMessage = (state: EngineState): string => JSON.stringify({ channel: ENGINE_CHANNEL, type: "state", state } satisfies PageToEngine);

const isRecord = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const short = (v: unknown, max: number) => (typeof v === "string" && v.length > 0 && v.length <= max ? v : null);
const count = (v: unknown) => (typeof v === "number" && Number.isInteger(v) && v >= 0 && v < 100_000 ? v : null);

/** A message from a renderer, parsed strictly; anything else is null. */
export function parseEngineMessage(data: unknown): EngineToPage | null {
  let value: unknown = data;
  if (typeof data === "string") { if (data.length > 4000) return null; try { value = JSON.parse(data); } catch { return null; } }
  if (!isRecord(value) || value.channel !== ENGINE_CHANNEL) return null;
  if (value.type === "ready") { const renderer = short(value.renderer, 40); return renderer ? { channel: ENGINE_CHANNEL, type: "ready", renderer } : null; }
  if (value.type === "drawn") {
    const key = short(value.key, 40), tokens = count(value.tokens), reach = count(value.reach);
    return key && tokens !== null && reach !== null ? { channel: ENGINE_CHANNEL, type: "drawn", key, tokens, reach } : null;
  }
  if (value.type === "intent") { const key = short(value.key, 40), text = short(value.text, 400); return key && text ? { channel: ENGINE_CHANNEL, type: "intent", key, text } : null; }
  return null;
}

/** The words a state offers: the hero's legal moves (battle), the hotspots' and exits' words (scene), the marks' (region). */
export function stateIntents(state: EngineState): string[] {
  switch (state.kind) {
    case "battle-map": return state.reach.map((row) => row.intent);
    case "scene": return sceneIntents(state);
    case "region": return state.marks.map((row) => row.intent);
  }
}

/** The intent the action box takes: only one of the state's own intents, of the state on screen, word for word — or, on
 * the battle map, a cell by its address (MERGE_PLAY_2B: «go to (7, 3)»), which is that cell's legal move in the state's
 * own words when the hero can reach it. */
export function acceptIntent(state: EngineState, message: { key: string; text: string }): string | null {
  if (message.key !== state.key) return null;
  if (stateIntents(state).includes(message.text)) return message.text;
  return state.kind === "battle-map" ? addressIntent(state.reach, message.text)?.intent ?? null : null;
}
