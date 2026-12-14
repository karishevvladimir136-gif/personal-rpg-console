// DM_PROMPT_DIET_1 Part D item 5 (P5, situational tools): a tool travels only while it can be used — `combat` while a
// fight is on (or the writer's turn starts one), `dungeon` on a level, `world_page` with a world sheet, `loot` where the
// ledger has something here. Every change of a request's toolset resets the provider's cache from the top (the tools come
// first in the cached prefix), so the toolsets are chosen once a turn and the reset is measured on the door's ledger.
// The two pages (P1): the writer's own tools are `roll`, `recall`, `world_page` and `ask_check`; `dungeon` and `loot` join
// them on a level and where the ledger has something (always, without P5).
import type { RuntimeSource } from "../../server-contracts.ts";
import type { DmToolDefinition } from "../../../server/dm/model/schema-compiler.ts";
import { compileToolset, type CompiledToolset } from "../../../server/dm/model/schema-compiler.ts";
import { dmLoopTools } from "../tools.ts";
import { dungeonPart } from "../../../live2d/dungeon/context-part.ts";
import { lootPart } from "../../../loot/context-part.ts";
import { WORLD_FACT_PREFIX } from "../../../world/digest.ts";
import type { Diet } from "./flags.ts";

import { WRITER_BASE, WRITER_TOOLS } from "../writer-guidance.ts";
import { writerDefinition } from "../two-pass/check-handoff.ts";
export { WRITER_BASE };
const hasWorldSheet = (source: RuntimeSource) => {
  const facts = source.privateState.fact;
  return !!facts && typeof facts === "object" && !Array.isArray(facts) && Object.keys(facts).some((key) => key.startsWith(WORLD_FACT_PREFIX));
};
export const onLevel = (source: RuntimeSource) => !!dungeonPart(source).text;
export const lootHereOf = (source: RuntimeSource) => !!lootPart(source).text;
export const fightOn = (source: RuntimeSource) => source.runtime.encounters.some((row) => row.status !== "ended");
const FIGHT_WORDS = /\b(attack|attacks|fight|combat|initiative|ambush|draws? (?:a|his|her|their) (?:sword|blade|knife|bow)|shoots?|charges?)\b|(атак|бой|драк|инициатив|засад)/iu;

/** The writer's tools this turn (null: the toolset as it was). */
export function dietWriterTools(source: RuntimeSource, diet: Diet): string[] | null {
  if (!diet.tools && !diet.twoPages) return null;
  if (!diet.tools) return [...WRITER_TOOLS];
  const names: string[] = [...WRITER_BASE];
  if (hasWorldSheet(source)) names.push("world_page");
  if (onLevel(source)) names.push("dungeon");
  if (lootHereOf(source)) names.push("loot");
  return names;
}
/** The bookkeeper's tools this turn, chosen on the writer's narration and ledger (null: as it was). */
export function dietBookkeeperTools(source: RuntimeSource, diet: Diet, writerText: string): string[] | null {
  if (!diet.tools) return null;
  return dmLoopTools.map((tool) => tool.name).filter((name) => name !== "roll" && name !== "ask_check"
    && (name !== "combat" || fightOn(source) || FIGHT_WORDS.test(writerText))
    && (name !== "dungeon" || onLevel(source))
    && (name !== "world_page" || hasWorldSheet(source))
    && (name !== "loot" || lootHereOf(source)));
}

const compiled = new Map<string, CompiledToolset>();
/** The compiled toolset of a list of names, kept (the same list gives the same bytes, so the cache holds). */
export function toolsetOf(names: readonly string[], writer = false): CompiledToolset {
  const key = (writer ? "writer:" : "") + names.join(",");
  if (!compiled.has(key)) {
    const tools = dmLoopTools.filter((tool: DmToolDefinition) => names.includes(tool.name));
    compiled.set(key, compileToolset(writer ? tools.map(writerDefinition) : tools));
  }
  return compiled.get(key)!;
}
