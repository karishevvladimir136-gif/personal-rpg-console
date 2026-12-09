// MERGE_ROUND_3 decision 8 (LOOT_1's (c)): the find is laid out before the DM writes. When the player's line is a search —
// the outcome turn of a search check the last turn asked for (ask_check → Roll), or a plain search with no check — the
// server runs `loot search` for the place, the party's room on a dungeon level, or the body the line names, before the
// DM's first word (a receipt, like the stated payment and the answer's roll; a resume finds it), and the DM's opening
// carries the result: «Found here: Undertow — a longsword …; a hoard …». The told guard (loot/told.ts) then has something
// to check the narration against and stays, as does «Narrate those things now» for the DM who still writes past it.
// Only where the ledger holds something seeded here: no ledger, nothing here — no call, no line.
import type { RuntimeSource, TurnLease } from "../server-contracts.ts";
import type { TurnInput } from "../contracts.ts";
import type { AnswerStep } from "./check-turn.ts";
import type { DmLoopCheckpoint, DmLoopReceipt, DmLoopReceiptResult, DmLoopToolCall } from "./contracts.ts";
import { executeDmLoopTool, type ToolContext } from "./execute.ts";
import type { ShadowState } from "./shadow.ts";
import { replayLoot } from "../../loot/tool.ts";
import type { LootThing } from "../../loot/ledger.ts";
import { areaCells } from "../../live2d/dungeon/level.ts";

export const SEARCH_FIRST_CALL = "loot-search-first";
export const isSearchFirst = (receipt: Pick<DmLoopReceipt, "call">) => receipt.call.id.startsWith(`${SEARCH_FIRST_CALL}:`);

/** A plain search in the player's words (EN, RU): searching, rummaging, looting a body, going through pockets or a chest.
 * «I look around» is not a search. */
const SEARCH = /\b(?:search(?:es|ing)?|rummag\w*|ransack\w*|loot(?:s|ing)? (?:the |his |her |their )?(?:bod(?:y|ies)|corpses?|room|chest|camp|pack)|go(?:es)? through (?:his|her|their|its|the) (?:pockets|things|pack|belongings|gear|bags?)|pat(?:s)? (?:him|her|them|it) down|check (?:the |his |her |their )?(?:bod(?:y|ies)|corpses?|pockets|chest|crates?|shelves))\b|обыск\w*|обшари\w*|обшарива\w*|ощупыва\w*|шарю|шарим|роюсь|роемся|ищу (?:в|на|под|среди|по)|ищем (?:в|на|под|среди|по)|проверяю (?:карманы|тело|тела|сундук|ящик)|осматриваю (?:тело|тела|труп|карманы|сундук|ящик|комнату)/iu;
/** A search check: the skill, or the moment's words, name looking for something. */
const SEARCH_CHECK = /investigation|perception|search|расслед|анализ|внимат|восприят|обыск|поиск|ищ/iu;

export const plainSearch = (line: string) => SEARCH.test(line);
export const searchCheck = (ask: { skill: string | null; reason: string }) => SEARCH_CHECK.test(`${ask.skill ?? ""} ${ask.reason}`);

/** Words a body's name and the player's line can share without naming the body (the live proof: «With the two of them
 * dead, I search the scavengers' camp» named «a scavenger with a crossbow» by its «with»). */
const FILLER = new Set(["with", "from", "that", "this", "them", "they", "their", "there", "then", "than", "what", "whatever", "when", "where", "which", "while",
  "have", "into", "onto", "over", "under", "near", "about", "some", "each", "every", "other", "still", "just", "only", "also", "here", "were", "been", "will",
  "would", "could", "should", "your", "yours", "mine", "dead",
  "этот", "этого", "эта", "этой", "того", "тот", "чтобы", "потом", "через", "после", "около", "возле", "рядом", "когда", "где", "тоже", "ещё", "уже", "только", "мёртв", "мертвы"]);
const words = (text: string) => text.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 4 && !FILLER.has(word));
/** The party's room on a dungeon level: the node of the area under the leader's cell. */
function partyNode(dungeon: ToolContext["dungeon"], here: string): string | null {
  const level = dungeon?.levels.find((row) => row.locationId === here);
  const cell = dungeon?.explorations.find((row) => row.locationId === here)?.party[0]?.cell;
  if (!level || !cell) return null;
  const area = level.areas.find((row) => areaCells(row, level.grid).some(([x, y]) => x === cell[0] && y === cell[1]));
  return area?.node ?? null;
}

/** What to search: the body the line names, else the party's room on a level, else the place (null: nothing seeded here).
 * On a dungeon level (`onLevel`) only the party's own room and the bodies in it: a level is never searched whole (the live
 * proof's dry run: the party in a passage, «search the camp» laid out the ring behind the shut winze door). */
export function searchTarget(things: readonly LootThing[], here: string, parent: string | null, line: string, node: string | null, onLevel = false): { foe?: string; node?: string } | null {
  const seeded = things.filter((row) => row.status === "seeded");
  const bodies = seeded.filter((row) => row.where.foe && (row.where.levelId === here || row.where.placeId === here) && (!onLevel || (!!node && row.where.node === node)));
  const said = new Set(words(line));
  const body = bodies.find((row) => words(row.where.label.replace(/\(.*\)/u, "")).some((word) => said.has(word)));
  if (body) return { foe: body.where.foe! };
  const loose = seeded.filter((row) => !row.where.foe && (row.where.levelId === here || row.where.placeId === here || (!!parent && row.where.placeId === parent && row.slot === "odd")));
  if (node && loose.some((row) => row.where.node === node)) return { node };
  if (onLevel) return bodies.length ? { foe: bodies[0].where.foe! } : null;
  if (loose.length) return {};
  return bodies.length ? { foe: bodies[0].where.foe! } : null;
}

/** The answer turn's (or a plain search's) server search, as the turn's next receipt; null: not a search, or nothing here. */
export async function searchFirst(input: { source: RuntimeSource; turn: TurnInput; loop: DmLoopCheckpoint; shadow: ShadowState; lease: TurnLease; ctx: ToolContext;
  answer: AnswerStep; recordDmTool: (lease: TurnLease, position: number, call: DmLoopToolCall, result: DmLoopReceiptResult) => Promise<DmLoopReceipt> }): Promise<DmLoopReceipt | null> {
  const { loop, shadow, turn, ctx, answer } = input;
  const recorded = loop.receipts.find(isSearchFirst);
  if (recorded) return recorded;
  if (turn.mode !== "game" || !ctx.loot || loop.receipts.some((row) => !isServerStep(row))) return null;
  const answered = !!answer.asked?.answered && !!answer.receipt?.result.ok;
  const searching = answered ? searchCheck(answer.asked!.ask) : !answer.asked && plainSearch(turn.input);
  if (!searching) return null;
  const here = shadow.snapshot.publicState.current_location_id;
  if (!here) return null;
  const place = shadow.snapshot.locations.find((row) => row.id === here);
  const parentId = (place?.detail as { parentId?: unknown } | null | undefined)?.parentId;
  const ledger = replayLoot(ctx.loot, ctx.receipts);
  const onLevel = !!ctx.dungeon?.levels.some((row) => row.locationId === here);
  const target = searchTarget(ledger.things, here, typeof parentId === "string" ? parentId : null, turn.input, partyNode(ctx.dungeon, here), onLevel);
  if (!target) return null;
  const call: DmLoopToolCall = { id: `${SEARCH_FIRST_CALL}:${turn.operationId}`, name: "loot", arguments: { action: "search", ...target } };
  const executed = executeDmLoopTool(shadow, call, { ...ctx, toolCalls: loop.receipts.length, receipts: loop.receipts });
  const receipt = await input.recordDmTool(input.lease, loop.receipts.length, call, executed.result);
  loop.receipts.push(receipt);
  return receipt;
}
/** The server's own steps before the DM (the answer's roll, the stated payment, the wizard's companion, the level taken). */
const isServerStep = (row: Pick<DmLoopReceipt, "call">) => row.call.name === "roll" || row.call.id === "wizard-companion" || row.call.id.startsWith("stated-payment")
  || row.call.id.startsWith("level-up:") || row.call.id.startsWith("ask-roll") || isSearchFirst(row);

type Shown = { name?: string; line?: string; coins?: string; fragment?: string; change?: string };
/** The opening's line: what the search laid out, before the player's line; the DM tells it in its first paragraph. */
export function searchFirstLine(receipt: DmLoopReceipt, ru: boolean): string {
  const result = receipt.result;
  if (!result.ok) return "";
  const value = result.value as { found?: Shown[]; stays?: number; said?: string };
  const found = value.found ?? [];
  const list = found.map((row) => `${row.name}${row.line ? ` — ${row.line}` : ""}${row.coins ? ` (${row.coins})` : ""}${row.fragment ? ` [${ru ? "первый фрагмент" : "first fragment"}: «${row.fragment}»]` : ""}`).join("; ");
  // the search's own words after its «Found: …» sentence: what is owed here, the bodies, what stays hidden and what to do
  const rest = (value.said ?? "").replace(/^Found: .*?take hands one over\.\s*/u, "").trim();
  const stays = found.length && rest ? ` ${rest}` : "";
  if (!found.length)
    return ru ? `Сервер обыскал место до твоего первого слова: ${value.said ?? "ничего не лежит открыто"}${stays}`
      : `The server searched here before your first word: ${value.said ?? "nothing lies loose"}${stays}`;
  return ru
    ? `Найдено здесь (сервер обыскал место до твоего первого слова; эти вещи уже отмечены найденными): ${list}.${stays} Расскажи о найденном в первом же абзаце, в истории — каждую как вещь (её строка, материал, метка; первый фрагмент целиком); loot take отдаёт вещь, когда герой её берёт.`
    : `Found here (the server searched before your first word; these things are marked found): ${list}.${stays} Tell what was found in your first paragraph, in the story — each as a thing (its line, the material, the mark; the first fragment in one piece); loot take hands one over when the hero picks it up.`;
}
