// FIGHT_FEEL_1: the fight's block in the DM's context tail (DM-only, beside the battlefield block): each foe's line, the
// objective, the clocks, the reinforcements, the boss's plan. Empty when there is no fight. MERGE_ROUND_3 Part 4: what
// this turn is for — the targets the server suggests now and the killing-blow ask, or, the turn after, the answer to the
// ask, a death or a wipe — is the fight's one line on the «this turn» card (`fightHint`), no longer in the block.
// MERGE_ROUND_4 item 7: the killing-blow ask only on the turn whose killing blow is asked.
import type { RuntimeSource } from "../gameplay/server-contracts.ts";
import { battlefieldFighters } from "../gameplay/dm-loop/battlefield.ts";
import { parseField } from "../live2d/battle/contracts.ts";
import { contourLine, contourOf, type Lang } from "./contour.ts";
import { RESPONSE_WORD } from "./morale.ts";
import { fightOptions } from "./options.ts";
import { fightKey, parseFightState, storedFights, type FightState } from "./state.ts";
import { suggestTarget, targetText, type PartyTarget } from "./targets.ts";

const DOWN = /dead|unconscious|dying|мертв|мёртв|без сознания|при смерти/iu;

type FightSource = Pick<RuntimeSource, "runtime" | "snapshot" | "privateState" | "dmOptions">;

/** The fight in play: the active encounter, its state, the fighters and the party as targets. */
function fightNow(source: FightSource) {
  const active = source.runtime.encounters.find((row) => row.status === "active");
  const bucket = source.privateState.npc as Record<string, unknown> | undefined;
  const state = active ? parseFightState(bucket?.[fightKey(active.id)]) : null;
  if (!active || !state) return null;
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
  const standing = state.foes.filter((foe) => !foe.down && fighters.some((f) => f.entityId === foe.id));
  const significant = standing.filter((foe) => foe.block.boss || bucket?.[`character_${foe.id}`] !== undefined || standing.length === 1).map((foe) => foe.name);
  return { active, state, field, fighters, party, standing, significant };
}

/** MERGE_ROUND_4 item 4: the clock in a fight, to the second (HH:MM:SS): the fight's start minute and its seconds since. */
export function fightClock(worldMinutes: number, clock: { startMinutes: number; seconds: number } | null): string {
  const total = clock ? clock.startMinutes * 60 + clock.seconds : worldMinutes * 60;
  const day = ((total % 86400) + 86400) % 86400;
  const two = (n: number) => String(n).padStart(2, "0");
  return `${two(Math.floor(day / 3600))}:${two(Math.floor((day % 3600) / 60))}:${two(day % 60)}`;
}
/** The active fight's clock to the second, or null (no fight with the stage's state). */
export function activeFightClock(source: FightSource): string | null {
  const active = source.runtime.encounters.find((row) => row.status === "active");
  const state = active ? parseFightState((source.privateState.npc as Record<string, unknown> | undefined)?.[fightKey(active.id)]) : null;
  return active && state ? fightClock(source.runtime.worldMinutes, state.clock) : null;
}

export function fightPart(source: FightSource): { text: string; dropped: string[]; used: number } {
  const l: Lang = source.snapshot.campaign.language === "ru" ? "ru" : "en";
  const ru = l === "ru";
  const lines: string[] = [];
  const now = fightNow(source);
  if (now) {
    const { active, state, fighters } = now;
    lines.push(ru ? "Бой (только для ведущего; линии — умолчания сервера по стат-блокам; оспорь, сказав об этом, — combat plan):" : "The fight (DM-only; the lines are the server's defaults from the stat blocks; overrule by saying so — combat plan):");
    for (const foe of state.foes) {
      const row = fighters.find((f) => f.entityId === foe.id);
      if (!row || foe.down) continue;
      const contour = contourOf(foe.block, foe.modelWords);
      const broken = foe.broken ? (ru ? ` Сейчас сломлен: ${RESPONSE_WORD.ru[foe.broken.response]}.` : ` Broken now: ${RESPONSE_WORD.en[foe.broken.response]}.`) : "";
      const telegraph = foe.telegraph && !foe.telegraph.landed ? (ru ? ` Объявлено: «${foe.telegraph.text}» (раунд ${foe.telegraph.round}).` : ` Telegraphed: «${foe.telegraph.text}» (round ${foe.telegraph.round}).`) : "";
      // the targets the server suggests now travel on the «this turn» card; the line keeps the contour's own rule
      lines.push(`- ${contourLine([foe.name], foe.block, contour, l)}${broken}${telegraph}`);
    }
    if (state.objective) lines.push(`- ${ru ? "Цель" : "Objective"}: ${state.objective.text}${state.objective.rounds ? ` (${active.round - state.startedRound + 1}/${state.objective.rounds})` : ""} — ${state.objective.status}`);
    for (const clock of state.clocks.filter((c) => !c.done)) lines.push(`- ${ru ? "Часы" : "Clock"}: ${clock.label} — ${clock.left} ${ru ? "р." : "rounds left"}${clock.lands ? `; ${clock.lands}` : ""}`);
    for (const group of state.reinforcements.filter((g) => !g.arrived)) lines.push(`- ${ru ? "Подкрепление" : "Reinforcements"}: ${group.refs.length} — ${group.due !== null ? (ru ? `в раунде ${group.due}` : `in round ${group.due}`) : (ru ? "по зову" : "on a call")}`);
    for (const boss of state.foes.filter((f) => f.block.boss && !f.down)) {
      const step = state.plan.find((s) => s.status === "open");
      lines.push(`- ${ru ? "Босс" : "Boss"} ${boss.name}: ${ru ? "действия злодея использованы" : "villain actions used"} ${boss.vaUsed.length}/${boss.block.villainActions.length}${step ? (ru ? `; следующий шаг плана: «${step.text}»` : `; the plan's next step: «${step.text}»`) : ""}`);
    }
    // MERGE_ROUND_4 item 4: the time scale of a fight (last, after the foes' lines) — a round is 6 seconds, the clock moves with the rounds
    lines.push(ru ? `- Время: раунд ${active.round}, ${fightClock(source.runtime.worldMinutes, state.clock)} — раунд длится 6 секунд; часы двигает сервер вместе с раундами (advance_time в бою не нужен).`
      : `- Time: round ${active.round}, ${fightClock(source.runtime.worldMinutes, state.clock)} — a round is 6 seconds; the server moves the clock with the rounds (no advance_time in a fight).`);
  }
  const text = lines.join("\n");
  return { text, dropped: [], used: Math.ceil(text.length / 3.5) };
}

/** MERGE_ROUND_3 Part 4: the fight's one line on the «this turn» card (tier 2, what is happening now). The turn after a
 * pause: what this turn is for (the killing blow's answer, a death, a wipe). In a fight: the killing-blow ask on the turn
 * whose killing blow is asked, then the targets the server suggests now, foe by foe. Null with no fight and nothing
 * pending.
 * MERGE_ROUND_4 item 7 (chaos T1–T11): the ask «if the hero's blow drops X … do not tell the blow» stood on every fight
 * turn with a significant foe standing, and the writer read «do not tell the blow» as a rule for every blow — T5's miss
 * was never told. Now the ask stands only on the turn whose killing blow is asked (the fight's pause «killing-blow» for
 * `operationId`); on that turn the DM, writer or single loop, also has it from the blow's own result (the fight hook's
 * line on the roll or the combat call that dropped the foe, before the narration of it is written). */
export function fightHint(source: FightSource, operationId: string | null = null): { key: string; tier: 2; line: string } | null {
  const l: Lang = source.snapshot.campaign.language === "ru" ? "ru" : "en";
  const ru = l === "ru";
  const options = fightOptions(source.dmOptions);
  // MERGE_ROUND_4 item 7: the turn before this one (a card built for a turn already on record skips that turn itself)
  const last = source.runtime.turns.filter((turn) => turn.status === "committed" && turn.id !== operationId).at(-1)?.id ?? null;
  const fights = storedFights(source.privateState as Record<string, unknown>);
  const recent = fights.find((row) => row.pause && row.pause.op === last) ?? null;
  if (recent?.pause) return { key: "fight", tier: 2, line: followUp(recent, l, options.mode) };
  const asked = operationId ? fights.find((row) => row.pause?.kind === "killing-blow" && row.pause.op === operationId)?.pause ?? null : null;
  const now = fightNow(source);
  if (!now && !asked) return null;
  const parts: string[] = [];
  if (asked && options.killingBlow)
    parts.push(ru ? `Добивающий удар — за игроком: ${asked.who} падает от руки героя — закончи ход на «Как ты хочешь это сделать?» — сам удар не рассказывай.`
      : `The killing blow is the player's: ${asked.who} falls by the hero's hand — end the turn on «How do you want to do this?» — do not tell the blow.`);
  const targets = !now ? [] : now.state.foes.flatMap((foe) => {
    const row = now.fighters.find((f) => f.entityId === foe.id);
    if (!row || foe.down) return [];
    const text = targetText(suggestTarget({ foe: row, contour: contourOf(foe.block, foe.modelWords), party: now.party, field: now.field, hitBy: foe.hitBy }), l);
    return text ? [`${foe.name} → ${text}`] : [];
  });
  if (targets.length) parts.push(`${ru ? "Цели сейчас (умолчание сервера)" : "Targets now (the server's default)"}: ${targets.join("; ")}.`);
  return parts.length ? { key: "fight", tier: 2, line: parts.join(" ") } : null;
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
