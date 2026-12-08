"use client";

import { useEffect, useMemo, useState } from "react";
import type { PublicTurn, VisibleCheck } from "@/lib/gameplay/contracts";
import { worldClock } from "@/lib/ui/campaign-view";
import { useLanguage } from "../language-context";
import { GameplayCheck } from "../gameplay-dice";
import { NarrationNamesValue, StoryText, type NarrationNames } from "../narration-names";
import { useCopy } from "../registry/primitives";
import { TurnTimeline } from "../registry/turn-timeline";
import { ChoiceChips } from "./choice-chips";
import { splitAdd, splitSentence, type SplitCounts, type TurnChoice } from "./choice-model";
import { Ribbon } from "./ribbon";
import { SurfaceCards, type ChangeUndo } from "./surface-cards";
import { turnCards, type ChangeCardData } from "./turn-cards";

// MERGE_PLAY_2B Part 3: the surface items of amendments 9 (continued), 11, 12 and 14 on synthetic turns, as the stand-in
// DM would leave them — the crit cards in the sides' colours and the doubled dice in two rows, the changes card (a thing's
// revision with its undo, a disposition, a place, a write not recorded yet), the choice chips, the ribbon's hour line,
// names linked and a companion's line with its chip, the tapped card's «✓ Rolled». FIX_PLAY_1: a roll the DM left untold
// (the interface line under the card, on the surface and in the game screen's timeline), a ruling's three lines with the
// card's «Outcome:» line, and an out-of-game note under the prose. Behind LIVE2D_ENGINE_PREVIEW=1; nothing is sent.

const HERO = "preview-bren";
const SIDES = { party: "#5fae9c", foe: "#d0633f" };
const check = (over: Partial<VisibleCheck>): VisibleCheck => ({
  id: "c1", kind: "attack", actorId: HERO, actorName: "Bren Hollow", dice: [20], kept: 20, modifier: 6, total: 26, success: true, dc: 13, advantage: "normal",
  interactive: false, canReroll: false, rollNumber: 1, reason: "Longsword", natural: "crit",
  addends: [{ source: "Strength", value: 3, kind: "sheet" }, { source: "Proficiency", value: 3, kind: "sheet" }], ...over,
});
const turn = (id: string, over: Partial<PublicTurn>): PublicTurn => ({
  id, campaign_id: "preview", session_id: null, mode: "game", input: "", companionId: null, listenerIds: [], status: "committed", expectedRevision: 0, committedRevision: 1,
  settingsRevision: 0, created_at: "", updated_at: "", narration: "", visualDescription: null, checks: [], proposal: null, failure: null, canRetry: false, canCancel: false, ...over,
});

function turnsOf(ru: boolean): PublicTurn[] {
  return [
    turn("crit", { checks: [{ ...check({ reason: ru ? "Длинный меч" : "Longsword" }), damage: { formula: "1d8+3", dice: [6, 4], modifier: 3, total: 13, critical: true } } as VisibleCheck],
      changes: [{ tool: "roll", ok: true, summary: `${ru ? "Длинный меч" : "Longsword"}: 26 — ${ru ? "получилось · урон 13 (крит, кости вдвойне)" : "success · damage 13 (critical, dice doubled)"}` }] }),
    turn("fumble", { checks: [check({ id: "c2", kind: "skill", dice: [1], kept: 1, modifier: 4, total: 5, success: false, natural: "fumble", dc: 15, reason: ru ? "Убеждение: Йорен" : "Persuasion: Joren",
      addends: [{ source: "Charisma", value: 2, kind: "sheet" }, { source: "Proficiency", value: 2, kind: "sheet" }] })],
      changes: [{ tool: "upsert_character", ok: true, summary: ru ? "Йорен: настороже → враждебно" : "Joren: wary → hostile" }] }),
    turn("changes", { changes: [
      { tool: "item", ok: true, summary: ru ? "Изменено: Секира (Карлах) → Секира адской крови · +1, +1к4 огонь" : "Changed: Karlach's Greataxe → Hellblood greataxe · +1, +1d4 fire" },
      { tool: "upsert_character", ok: true, summary: ru ? "Рилла: нет → настороже" : "Rhylla: none → wary" },
      { tool: "upsert_place", ok: true, summary: ru ? "Новое место: Погреб Колокола" : "New place: The Bell's cellar" },
      { tool: "item", ok: true, summary: ru ? "Получено: Ключ от погреба" : "Gained: Cellar key" }],
      stats: { requests: 2, latencyMs: 0, firstTextMs: null, costUsd: 0, cacheReadShare: null, rejectedCalls: 1, effort: null, unrecorded: [ru ? "не записано: фляга с кровью" : "not recorded: the vial of hellblood"] } }),
    // FIX_PLAY_1 Part 1: the DM never told what came of this roll — the interface line under the card.
    turn("untold", { checks: [plain("c3", ru ? "Анализ: щель у причала" : "Investigation: the gap by the quay", 9, 3, 10)], cardLines: { untold: ["c3"] } }),
    // FIX_PLAY_1 Part 2 (amendment 15-cont): an improvised action's ruling on the card, and the card's «Outcome:» line.
    turn("ruled", { checks: [plain("c4", ru ? "Магия: почуять волшебство" : "Arcana: feel for magic", 14, 3, 13)], cardLines: {
      ruling: { c4: ru ? { check: "Магия, обычная: «Обнаружения магии» нет в книге", cost: "минута неподвижности; констебль идёт дальше", ceiling: "где и насколько сильно, но не что это" }
        : { check: "Arcana, normal: no Detect Magic in the book", cost: "a minute standing still; the constable keeps walking", ceiling: "where it is and how strong, not what it is" } },
      outcome: { c4: ru ? "Под третьей сваей что-то тянет, как холодный ток." : "Something pulls under the third pile, like a cold current." } } }),
  ];
}

/** A plain skill card (no crit): the die, the bonus, the difficulty. */
function plain(id: string, reason: string, die: number, modifier: number, dc: number): VisibleCheck {
  return check({ id, kind: "skill", dice: [die], kept: die, modifier, total: die + modifier, dc, success: die + modifier >= dc, natural: null, reason,
    addends: [{ source: "Intelligence", value: modifier, kind: "sheet" }] });
}

/** FIX_PLAY_1: the game screen's timeline for one turn — the prose, the untold card with its line, the out-of-game note. */
function timelineTurn(ru: boolean): PublicTurn {
  return turn("timeline", { narration: ru ? "Ты обходишь штабель и смотришь вдоль щели к воде." : "You walk round the stack and look along the gap to the water.",
    checks: [plain("c5", ru ? "Анализ: щель у причала" : "Investigation: the gap by the quay", 6, 3, 10)], cardLines: { untold: ["c5"] },
    outOfGame: [ru ? "(Вне игры: бросок за тебя — кубики на сервере.)" : "(Out of game: I rolled for you — the dice are the server's.)"] });
}

export function TurnPreview2b({ lang }: { lang: "ru" | "en" }) {
  const { setLanguage } = useLanguage();
  useEffect(() => setLanguage(lang), [lang, setLanguage]);
  const c = useCopy();
  const ru = lang === "ru";
  const turns = useMemo(() => turnsOf(ru), [ru]);
  const [undone, setUndone] = useState<string[]>([]);
  const undoOf = (card: ChangeCardData): ChangeUndo | null => card.revision && !undone.includes(card.key)
    ? { label: c("Вернуть как было", "Put it back as it was"), run: () => setUndone((rows) => [...rows, card.key]) } : null;
  const choice: TurnChoice = { options: ru ? ["культист у двери", "культист у алтаря"] : ["the cultist by the door", "the cultist at the altar"], split: 5 };
  const [counts, setCounts] = useState<SplitCounts>({});
  const [sent, setSent] = useState<string | null>(null);
  const doors: TurnChoice = { options: ru ? ["левая дверь", "правая дверь", "назад"] : ["the left door", "the right door", "back the way we came"] };
  const [picked, setPicked] = useState<string | null>(null);
  const names: NarrationNames = { campaignId: "preview", speakers: [{ id: "preview-karlach", name: "Karlach" }, { id: "preview-rhylla", name: "Rhylla" }],
    things: [{ kind: "entity", id: "preview-rhylla", name: "Rhylla" }, { kind: "entity", id: "preview-karlach", name: "Karlach" }, { kind: "location", id: "preview-bell", name: ru ? "Утонувший Колокол" : "The Drowned Bell" },
      { kind: "item", id: "preview-axe", name: ru ? "Секира адской крови" : "Hellblood greataxe" }] };
  const story = ru
    ? "След ведёт мимо Утонувшего Колокола к погребу. Дверь открыта, внизу темно.\nKarlach трогает секиру адской крови. «Можно спуститься тихо — или позвать их. Что выберешь?»"
    : "The marks lead past The Drowned Bell to the cellar. Its door stands open; below is dark.\nKarlach rests a hand on her Hellblood greataxe. “We go down quiet, or we call them up. Your pick?”\nRhylla says nothing.";
  const clock = worldClock(1860, ru ? "ru" : "en", null, { hour: true });
  return (
    <main style={{ padding: 16, background: "#0d0c0b", minHeight: "100vh", color: "#efe6d4", display: "flex", gap: 20, alignItems: "flex-start", flexWrap: "wrap" }} data-testid="turn-preview-2b">
      <section style={{ display: "flex", gap: 14, flexWrap: "wrap", alignItems: "flex-start" }}>
        {turns.map((row) => <div key={row.id} style={{ width: 290 }} data-preview-turn={row.id}><SurfaceCards cards={turnCards(row, { heroId: HERO })} sides={SIDES} undoOf={undoOf} /></div>)}
        <div style={{ width: 360 }} data-testid="pending-card"><GameplayCheck check={check({ id: "p1", kind: "skill", dice: [14], kept: 14, natural: null, modifier: 3, total: 17, dc: 15, reason: ru ? "Магия" : "Arcana", interactive: true })} ready /></div>
      </section>
      <div style={{ width: 420 }} data-testid="timeline-preview">
        <TurnTimeline turn={timelineTurn(ru)} trace={null} label={c("Ведущий", "DM")} heroId={HERO} party={[HERO]} busy={false} onCommand={() => {}} />
      </div>
      <div style={{ width: 380, height: 560, display: "flex" }} data-testid="ribbon-preview">
        <Ribbon clock={clock} history={[]} campaignId="preview" companionRolls="dm" topKey="t" lead={(
          <>
            <ChoiceChips choice={choice} counts={counts} onPick={(option) => setCounts((prior) => splitAdd(prior, option, 5))} onSend={() => setSent(splitSentence(counts, ru))} />
            <ChoiceChips choice={doors} counts={{}} onPick={setPicked} onSend={() => {}} />
          </>
        )}>
          <NarrationNamesValue value={names}>
            <div className="prose" style={{ whiteSpace: "pre-wrap", padding: "8px 2px" }} data-testid="story"><StoryText text={story} /></div>
          </NarrationNamesValue>
          {sent && <p data-testid="sent" style={{ color: "#e7c47d" }}>{sent}</p>}
          {picked && <p data-testid="picked" style={{ color: "#e7c47d" }}>{picked}</p>}
        </Ribbon>
      </div>
    </main>
  );
}
