// FIGHT_FEEL_1: the fight's block in the DM's context tail (DM-only, beside the battlefield block): each foe's line with
// the target the server suggests now, the objective, the clocks, the reinforcements, the boss's plan; and, the turn after,
// the killing-blow ask, a death or a wipe — what this turn is for. Empty when there is no fight and nothing pending.
import type { RuntimeSource } from "../gameplay/server-contracts.ts";
import { battlefieldFighters } from "../gameplay/dm-loop/battlefield.ts";
import { parseField } from "../live2d/battle/contracts.ts";
import { contourLine, contourOf, type Lang } from "./contour.ts";
import { RESPONSE_WORD } from "./morale.ts";
import { fightOptions } from "./options.ts";
import { fightKey, parseFightState, storedFights, type FightState } from "./state.ts";
import { suggestTarget, targetText, type PartyTarget } from "./targets.ts";

const DOWN = /dead|unconscious|dying|мертв|мёртв|без сознания|при смерти/iu;

export function fightPart(source: Pick<RuntimeSource, "runtime" | "snapshot" | "privateState" | "dmOptions">): { text: string; dropped: string[]; used: number } {
  const l: Lang = source.snapshot.campaign.language === "ru" ? "ru" : "en";
  const ru = l === "ru";
  const lines: string[] = [];
  const active = source.runtime.encounters.find((row) => row.status === "active");
  const bucket = source.privateState.npc as Record<string, unknown> | undefined;
  const state = active ? parseFightState(bucket?.[fightKey(active.id)]) : null;
  if (active && state) {
    const field = parseField((active as { public_field?: unknown }).public_field);
    const fighters = battlefieldFighters(source, active.id);
    const party: PartyTarget[] = fighters.filter((row) => row.combatant.side === "party" && row.entityId).map((row) => {
      const entity = source.snapshot.entities.find((e) => e.id === row.entityId);
      const sheet = entity?.character_sheet && typeof entity.character_sheet === "object" ? entity.character_sheet as Record<string, unknown> : null;
      return { id: row.entityId!, name: row.name, placement: row.placement, hp: entity?.hp ?? null, max: entity?.max_hp ?? null,
        down: row.combatant.conditions.some((c) => DOWN.test(c)) || (entity?.hp ?? 1) <= 0,
        caster: (Array.isArray(sheet?.spells) && (sheet!.spells as unknown[]).length > 0) || /wizard|sorcer|warlock|cleric|druid|bard|волшеб|чароде|колдун|жрец|друид|бард/iu.test(String(sheet?.role ?? "")),
        light: source.snapshot.items.some((item) => item.equipped_entity_id === row.entityId && item.quantity > 0 && /torch|lantern|lamp|факел|фонар|лампа/iu.test(item.name)) };
    });
    lines.push(ru ? "Бой (только для ведущего; линии — умолчания сервера по стат-блокам; оспорь, сказав об этом, — combat plan):" : "The fight (DM-only; the lines are the server's defaults from the stat blocks; overrule by saying so — combat plan):");
    for (const foe of state.foes) {
      const row = fighters.find((f) => f.entityId === foe.id);
      if (!row || foe.down) continue;
      const contour = contourOf(foe.block, foe.modelWords);
      const target = targetText(suggestTarget({ foe: row, contour, party, field, hitBy: foe.hitBy }), l);
      const broken = foe.broken ? (ru ? ` Сейчас сломлен: ${RESPONSE_WORD.ru[foe.broken.response]}.` : ` Broken now: ${RESPONSE_WORD.en[foe.broken.response]}.`) : "";
      const telegraph = foe.telegraph && !foe.telegraph.landed ? (ru ? ` Объявлено: «${foe.telegraph.text}» (раунд ${foe.telegraph.round}).` : ` Telegraphed: «${foe.telegraph.text}» (round ${foe.telegraph.round}).`) : "";
      lines.push(`- ${contourLine([foe.name], foe.block, contour, l, target)}${broken}${telegraph}`);
    }
    // the writer of the split narrates before the bookkeeper's combat call sets the pause: it sees the ask here first
    const standing = state.foes.filter((foe) => !foe.down && fighters.some((f) => f.entityId === foe.id));
    const significant = standing.filter((foe) => foe.block.boss || bucket?.[`character_${foe.id}`] !== undefined || standing.length === 1).map((foe) => foe.name);
    if (significant.length && fightOptions(source.dmOptions).killingBlow)
      lines.push(ru ? `- Добивающий удар — за игроком: если удар героя валит ${significant.join(", ")}, закончи ход на «Как ты хочешь это сделать?» — сам удар не рассказывай.`
        : `- The killing blow is the player's: if the hero's blow drops ${significant.join(", ")}, end the turn on «How do you want to do this?» — do not tell the blow.`);
    if (state.objective) lines.push(`- ${ru ? "Цель" : "Objective"}: ${state.objective.text}${state.objective.rounds ? ` (${active.round - state.startedRound + 1}/${state.objective.rounds})` : ""} — ${state.objective.status}`);
    for (const clock of state.clocks.filter((c) => !c.done)) lines.push(`- ${ru ? "Часы" : "Clock"}: ${clock.label} — ${clock.left} ${ru ? "р." : "rounds left"}${clock.lands ? `; ${clock.lands}` : ""}`);
    for (const group of state.reinforcements.filter((g) => !g.arrived)) lines.push(`- ${ru ? "Подкрепление" : "Reinforcements"}: ${group.refs.length} — ${group.due !== null ? (ru ? `в раунде ${group.due}` : `in round ${group.due}`) : (ru ? "по зову" : "on a call")}`);
    for (const boss of state.foes.filter((f) => f.block.boss && !f.down)) {
      const step = state.plan.find((s) => s.status === "open");
      lines.push(`- ${ru ? "Босс" : "Boss"} ${boss.name}: ${ru ? "действия злодея использованы" : "villain actions used"} ${boss.vaUsed.length}/${boss.block.villainActions.length}${step ? (ru ? `; следующий шаг плана: «${step.text}»` : `; the plan's next step: «${step.text}»`) : ""}`);
    }
  }
  // the turn after: what this turn is for
  const last = source.runtime.turns.filter((turn) => turn.status === "committed").at(-1)?.id ?? null;
  const recent = storedFights(source.privateState as Record<string, unknown>).find((row) => row.pause && row.pause.op === last) ?? null;
  if (recent?.pause) lines.push(followUp(recent, l, fightOptions(source.dmOptions).mode));
  const text = lines.join("\n");
  return { text, dropped: [], used: Math.ceil(text.length / 3.5) };
}

function followUp(state: FightState, l: Lang, mode: "saves" | "heroic"): string {
  const ru = l === "ru";
  const pause = state.pause!;
  if (pause.kind === "killing-blow") return ru ? `Прошлый ход кончился на «Как ты хочешь это сделать?» для ${pause.who}: реплика игрока — это добивающий удар; расскажи его так, как он сказал, первым.`
    : `The last turn ended on «How do you want to do this?» for ${pause.who}: the player's line is the killing blow — tell it as they said it, first.`;
  if (pause.kind === "death") return ru ? `${pause.who} погиб в прошлом ходу: этот ход — партии, что она делает теперь.` : `${pause.who} died last turn: this turn is the party's — what they do now.`;
  return state.wipe?.mode === "heroic" || mode === "heroic"
    ? (ru ? "Партия пала в прошлом ходу. Режим «Героический»: мёртвый — мёртв; что дальше — решают обстоятельства." : "The party fell last turn. Heroic mode: dead is dead; what follows is the circumstances'.")
    : (ru ? "Партия пала в прошлом ходу. Режим «Сохранения»: теперь, вне вымысла, предложи откат — сохранение перед этим боем или на N ходов назад; решает игрок." : "The party fell last turn. Saves mode: now, outside the fiction, offer the rollback — the save before this fight, or N turns back; the player decides.");
}
