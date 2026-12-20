// PLAY_4_FIXES_2 item 6: the companion the player set in the wizard's hero step reaches the record. On the first DM-loop turn
// that finds the hero's companion line (src/lib/adventures/wizard-companion.ts) not yet applied, the server makes one
// upsert_character call of its own — the companion in the party, present, with the hit points, armour class and attacks
// the player gave (or none: the DM sets them) — as the turn's first receipt, and the DM's opening says so. Once a campaign
// (a private fact marks it; a resume finds the receipt).
import type { RuntimeSource, TurnLease } from "../server-contracts.ts";
import type { TurnInput } from "../contracts.ts";
import type { DmLoopCheckpoint, DmLoopReceipt, DmLoopReceiptResult, DmLoopToolCall } from "./contracts.ts";
import { executeDmLoopTool, type ToolContext } from "./execute.ts";
import type { ShadowState } from "./shadow.ts";
import { ebbInvitation, ebbParty } from "../../adventures/ebb-party.ts";
import { companionNumbers, companionOf } from "../../adventures/wizard-companion.ts";

export const WIZARD_COMPANION_CALL = "wizard-companion";
const APPLIED = "wizard_companion";

/** The step: game and companion turns, before the DM's first call; null when there is nothing to apply. */
export async function applyWizardCompanion(input: { source: RuntimeSource; turn: TurnInput; loop: DmLoopCheckpoint; shadow: ShadowState; lease: TurnLease; ctx: ToolContext;
  heroId: string | null; recordDmTool: (lease: TurnLease, position: number, call: DmLoopToolCall, result: DmLoopReceiptResult) => Promise<DmLoopReceipt> }): Promise<DmLoopReceipt | DmLoopReceipt[] | null> {
  const { loop, shadow, turn } = input;
  const recorded = loop.receipts.find((row) => row.call.id === WIZARD_COMPANION_CALL);
  if (recorded) return recorded;
  if ((turn.mode !== "game" && turn.mode !== "companion") || !input.heroId || shadow.privateValue("fact", APPLIED) !== null) return null;
  const hero = shadow.entity(input.heroId);
  const companion = companionOf(hero?.details);
  if (!companion) return applyEbbParty(input);
  const numbers = companionNumbers(companion.numbers);
  const existing = shadow.snapshot.entities.find((row) => row.campaign_id === shadow.campaignId && row.kind !== "player" && row.kind !== "faction"
    && row.name.toLocaleLowerCase() === companion.name.toLocaleLowerCase());
  const sheet = { role: companion.role.slice(0, 120), ...(numbers.armorClass !== null ? { armorClass: numbers.armorClass } : {}), ...(numbers.attacks.length ? { attacks: numbers.attacks } : {}) };
  const call: DmLoopToolCall = { id: WIZARD_COMPANION_CALL, name: "upsert_character", arguments: {
    ...(existing ? { ref: existing.id } : { name: companion.name, localKey: "wizard-companion", description: companion.role }),
    kind: "companion", party: true, present: true, sheet,
    ...(numbers.hp !== null ? { hp: numbers.hp, maxHp: numbers.hp } : {}),
    ...(companion.numbers ? { statblock: `As the player set it in the wizard: ${companion.numbers}` } : {}),
  } as DmLoopToolCall["arguments"] };
  const executed = executeDmLoopTool(shadow, call, input.ctx);
  if (executed.result.ok) shadow.setPrivate("fact", APPLIED, JSON.stringify({ name: companion.name, operationId: turn.operationId }));
  const receipt = await input.recordDmTool(input.lease, loop.receipts.length, call, executed.result);
  loop.receipts.push(receipt);
  return receipt;
}

// The owner already approved these three public NPCs. Promote those records in place
// before the first game action. A retry continues the same receipt sequence.
async function applyEbbParty(input: Parameters<typeof applyWizardCompanion>[0]) {
  const { source, turn, loop, shadow } = input;
  if (turn.mode !== "game") return null;
  const lang = ebbInvitation(source.adventureContext?.premise);
  if (!lang || source.runtime.turns.some(row => row.mode === "game" && row.status === "committed")) return null;
  const ru = lang === "ru";
  const roster = ebbParty(lang).map(member => ({
    member, actor: source.snapshot.entities.find(row => row.campaign_id === shadow.campaignId &&
      row.kind === "npc" && row.name === member.name && row.details === member.description),
  }));
  if (roster.some(row => !row.actor)) return null; // Edited or removed in review.
  const receipts: DmLoopReceipt[] = [];
  const register = async (call: DmLoopToolCall) => {
    let receipt = loop.receipts.find(row => row.call.id === call.id);
    if (!receipt) {
      const executed = executeDmLoopTool(shadow, call, { ...input.ctx, toolCalls: loop.receipts.length });
      receipt = await input.recordDmTool(input.lease, loop.receipts.length, call, executed.result);
      loop.receipts.push(receipt);
    }
    receipts.push(receipt);
    return receipt.result.ok;
  };
  for (const [i, { member, actor }] of roster.entries()) {
    const ref = actor!.id, id = `ebb-key-${i}`;
    const ready = await register({ id, name: "upsert_character", arguments: {
      ref, kind: "companion", party: true, present: true,
      hp: member.hp, maxHp: member.hp, sheet: member.sheet, gear: member.gear,
      stats: [{ name: "level", value: member.sheet.level }, { name: "attack", value: member.attack },
        { name: "defense", value: member.sheet.armorClass }],
    } as unknown as DmLoopToolCall["arguments"] });
    if (!ready || !member.sheet.spells.length) continue;
    for (const [level, max] of [[1, 4], [2, 2]] as const) {
      await register({ id: `${id}-slot-${level}`, name: "resource", arguments: {
        actorRef: ref, resource: `spell_slots_${level}`, max, set: max,
        label: ru ? `Ячейки ${level} круга` : `Level ${level} spell slots`,
        reason: ru ? "Начальные ячейки заклинателя" : "Starting spell slots",
      } });
    }
  }
  return receipts;
}

/** The DM's opening line for it. */
export function wizardCompanionLine(receipt: DmLoopReceipt | DmLoopReceipt[], ru: boolean): string {
  if (Array.isArray(receipt)) {
    const lines = [ru
      ? "Спутники уже в журнале. Сохрани их записи и голоса. Списывай ячейки каждого заклинателя отдельно."
      : "These companions are already on record. Keep their sheets and individual voices. Track each caster’s own slots."];
    for (const { call, result } of receipt) {
      if (!result.ok) { lines.push(result.reason); continue; }
      if (call.name !== "upsert_character") continue;
      const sheet = call.arguments.sheet as { armorClass: number; attacks: string[]; skills: string[]; spells: { name: string }[] };
      lines.push(`${result.value.name} (${result.value.id}): HP ${call.arguments.hp}, AC ${sheet.armorClass}, ` +
        [...sheet.skills, ...sheet.attacks, ...sheet.spells.map(s => s.name)].join(", "));
    }
    return lines.join("\n");
  }
  const args = receipt.call.arguments as { hp?: number; sheet?: { armorClass?: number; attacks?: string[] }; name?: string };
  const name = receipt.result.ok ? String((receipt.result.value as { name?: unknown }).name ?? args.name ?? "") : String(args.name ?? "");
  if (!receipt.result.ok) return ru ? `Спутник из мастера кампании не записан: ${receipt.result.reason}.` : `The companion from the campaign wizard was not recorded: ${receipt.result.reason}.`;
  const parts = [args.hp ? `HP ${args.hp}/${args.hp}` : null, args.sheet?.armorClass ? `AC ${args.sheet.armorClass}` : null, ...(args.sheet?.attacks ?? [])].filter(Boolean);
  if (ru) return parts.length ? `Спутник, которого игрок задал в мастере кампании, теперь в записях и в отряде: ${name} (${parts.join(", ")}). Это его числа; держись их.`
    : `Спутник, которого игрок задал в мастере кампании, теперь в записях и в отряде: ${name}. Его числа — на твоё усмотрение: задай их через upsert_character (hp, maxHp, sheet), когда он впервые понадобится.`;
  return parts.length ? `The companion the player set in the campaign wizard is now on record, in the party: ${name} (${parts.join(", ")}). These are their numbers; keep to them.`
    : `The companion the player set in the campaign wizard is now on record, in the party: ${name}. Their numbers are yours to set: give them with upsert_character (hp, maxHp, sheet) when they first matter.`;
}
