// LEVELING_1: the DM's `level` tool, its schema only (no runtime imports, so the tool list can carry it anywhere). Lean on
// purpose: the schema sits in every turn's cached prefix; bounds and shapes are the executor's (tool.ts).
import type { DmSchema, DmToolDefinition } from "../server/dm/model/schema-compiler.ts";

export const LEVEL_ACTIONS = ["award", "beat", "reach", "offer", "band", "take"] as const;
const str = (description?: string): DmSchema => ({ type: "string", ...(description ? { description } : {}) });
const opt = <T extends DmSchema>(schema: T): T => ({ ...schema, optional: true });
const int = (minimum: number, maximum: number, description?: string): DmSchema => ({ type: "integer", minimum, maximum, ...(description ? { description } : {}) });
const list = (items: DmSchema, description?: string): DmSchema => ({ type: "array", items, ...(description ? { description } : {}) });

export const LEVEL_TOOL: DmToolDefinition = {
  name: "level",
  strict: { anthropic: false, openai: false },
  description: "The party's level (5e): milestones decide, XP shows. A fight's XP comes by itself at combat end (give cr on the hp rows). "
    + "award: a small XP award for a puzzle solved or a talk that mattered (capped per turn). "
    + "beat: plan a beat of your DM-only plan that grants a level — a level's climax, a closed quest (questRef: reached when it completes), a realm's turn; spread them at the pace you are shown. "
    + "reach: the beat is reached — the level is earned and waits on the player's «Level up» card, which they press when they choose; never raise the hero's level through the sheet. "
    + "offer: for the earned level, its new features and the choices the card shows, from the campaign system (hitDie only when not the class's). "
    + "band: a place's own level band (min; max for a range the first visit locks) and its word; it never follows the party's level. take is the card's, not yours.",
  parameters: {
    type: "object",
    properties: {
      action: { type: "string", enum: [...LEVEL_ACTIONS] },
      xp: opt(int(1, 100000, "award.")),
      reason: opt(str("award: what earned it (the player sees it).")),
      key: opt(str("beat, reach.")),
      title: opt(str("beat.")),
      level: opt(int(1, 20, "beat: the level it grants; take.")),
      questRef: opt(str("beat.")),
      placeRef: opt(str("beat, band.")),
      min: opt(int(1, 20, "band.")),
      max: opt(int(1, 20, "band.")),
      word: opt(str("band: «a mine for a bigger crew».")),
      features: opt(list(str(), "offer.")),
      choices: opt(list({ type: "object", properties: { label: str(), options: list(str()) } }, "offer.")),
      hitDie: opt(int(4, 12, "offer.")),
      picks: opt(list({ type: "object", properties: { label: str(), option: str() } }, "take.")),
    },
  },
};
