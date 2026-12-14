// DM_PROMPT_DIET_1 Part D item 3 (and P1's two pages): the writer's page in the cache order — the campaign (role, layer,
// the world with its canon digest; one hour), the session (the digests of the sessions before, the notebook, the likes;
// one hour), the scene (the scene packet: the party, the people by presence with their models, the journal, the secrets
// and plans the scene needs; five minutes), the turn (the verbatim history, the volatile blocks, «now», the card and the
// facts table last; no mark). The page rule (docs/CLOUD.md, the head of context.ts) counts what it adds and removes.
import type { DmSystemBlock } from "../../../server/dm/model/contracts.ts";
import type { RuntimeSource } from "../../server-contracts.ts";
import { estimateTokens } from "../tokens.ts";
import type { Diet } from "./flags.ts";

type PagePart = string | { text: string; dropped: string[] };
export type DietPageInput = {
  diet: Diet; ru: boolean; howToDm: string; world: string; session: PagePart[]; scene: PagePart[]; history: string[]; turn: PagePart[];
  roleDropped?: string[]; worldDropped?: string[]; historyDropped?: string[];
};
export type DietLayerReport = { layer: number; budgetTokens: number; usedTokens: number; dropped: string[] };
const join = (parts: PagePart[]) => parts.map((part) => (typeof part === "string" ? part : part.text).trim()).filter(Boolean).join("\n\n");
const omitted = (parts: PagePart[]) => parts.flatMap((part) => typeof part === "string" ? [] : part.dropped);

export function dietPage(input: DietPageInput): { system: DmSystemBlock[]; layers: DietLayerReport[] } {
  const session = join(input.session);
  const scene = join(input.scene);
  const turn = join([...input.history.length ? [input.history.join("\n")] : [], ...input.turn]);
  const system: DmSystemBlock[] = [
    { text: input.howToDm, cache: true, ttl: "1h", breakpoint: false },
    { text: input.world || (input.ru ? "Мир: см. ниже." : "The world: see below."), cache: true, ttl: "1h" },
    ...(session ? [{ text: session, cache: true, ttl: "1h" as const }] : []),
    { text: scene || (input.ru ? "Сцена: пока пусто." : "The scene: nothing recorded yet."), cache: true, ttl: "5m" },
    { text: turn, cache: false },
  ];
  // The diet's blocks carry their own caps (presence, the digest, the verbatim window): a block's budget is its mass.
  const report = (layer: number, text: string, dropped: string[] = []): DietLayerReport =>
    ({ layer, budgetTokens: estimateTokens(text), usedTokens: estimateTokens(text), dropped });
  // Carry omissions from the exact parts on this page, including an entirely dropped session block.
  const sessionDrops = omitted(input.session);
  const layers = [report(1, input.howToDm, input.roleDropped), report(2, system[1].text, input.worldDropped),
    ...(session ? [report(7, session, sessionDrops)] : []),
    report(3, system.at(-2)!.text, [...(session ? [] : sessionDrops), ...omitted(input.scene)]),
    report(5, turn, [...(input.historyDropped ?? []), ...omitted(input.turn)])];
  return { system, layers };
}

/** P1: the party's hit points, conditions and the things they carry, for the writer's page (the records with their IDs
 * stay on the bookkeeper's). */
export function partyStatus(source: RuntimeSource): string {
  const { snapshot, runtime } = source;
  const controlled = new Set(runtime.configuration?.controlledEntityIds ?? []);
  const party = snapshot.entities.filter((row) => row.kind === "player" || (row.kind === "companion" && controlled.has(row.id)));
  if (!party.length) return "";
  const lines = party.map((row) => {
    const things = snapshot.items.filter((item) => item.owner_entity_id === row.id && item.quantity > 0)
      .map((item) => `${item.name}${item.quantity > 1 ? ` ×${item.quantity}` : ""}${item.equipped_slot ? " (in hand or worn)" : ""}`);
    const carried = things.join(", ");
    return `- ${row.name}: HP ${row.hp}/${row.max_hp}${row.conditions.length ? `; ${row.conditions.join(", ")}` : ""}${carried ? `; carries ${carried.length > 500 ? `${carried.slice(0, 499)}…` : carried}` : ""}.`;
  });
  return `The party now (hit points, conditions, things carried):\n${lines.join("\n")}`;
}
