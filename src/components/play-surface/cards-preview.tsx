"use client";

import { useEffect, useMemo } from "react";
import type { PublicTurn, VisibleCheck } from "@/lib/gameplay/contracts";
import { useLanguage } from "../language-context";
import { useCopy } from "../registry/primitives";
import { DieFace } from "./die-face";
import { DIE_SIDES } from "./dice-glyphs";
import { placeOnPicture, speechLinesOf } from "./ribbon-model";
import { SpeechLines, SurfaceCards, TurnToast } from "./surface-cards";
import { turnCards } from "./turn-cards";
import k from "./surface-cards.module.css";

// MERGE_PLAY_2 amendment 9: the roll cards, the damage cards and the dice drawn from synthetic public turns — the same
// path the surface takes (a turn's record → turnCards → the cards). Behind LIVE2D_ENGINE_PREVIEW=1; nothing is sent.

const HERO = "preview-bren";
const check = (over: Partial<VisibleCheck>): VisibleCheck => ({
  id: "c1", kind: "attack", actorId: HERO, actorName: "Bren Hollow", dice: [17], kept: 17, modifier: 8, total: 25, success: true, dc: 13, advantage: "normal",
  interactive: false, canReroll: false, rollNumber: 1, reason: "Melee attack",
  addends: [{ source: "Strength", value: 5, kind: "sheet" }, { source: "Proficiency", value: 3, kind: "sheet" }], ...over,
});
const turn = (id: string, over: Partial<PublicTurn>): PublicTurn => ({
  id, campaign_id: "preview", session_id: null, mode: "game", input: "", companionId: null, listenerIds: [], status: "committed", expectedRevision: 0, committedRevision: 1,
  settingsRevision: 0, created_at: "", updated_at: "", narration: "", visualDescription: null, checks: [], proposal: null, failure: null, canRetry: false, canCancel: false, ...over,
});

function samples(ru: boolean): PublicTurn[] {
  const hitText = ru ? "Брен ныряет под замах. Клинок входит волку в плечо, и тот взвизгивает. Стая отступает на шаг." : "Bren ducks under the swing. The blade bites into the wolf's shoulder and it yelps. The pack gives a step.";
  const hitAt = hitText.indexOf(ru ? "Клинок" : "The blade");
  return [
    // An attack that hits, the DM's line, its damage (the record names the dice: 2d6+3).
    turn("hit", { narration: hitText, checks: [{ ...check({ reason: ru ? "Удар мечом" : "Melee attack" }), damage: { formula: "2d6+3", dice: [5, 2], modifier: 3, total: 10 } } as VisibleCheck],
      changes: [{ tool: "roll", ok: true, summary: `${ru ? "Удар мечом" : "Melee attack"}: 25 — ${ru ? "получилось · урон 10" : "success · damage 10"}`, at: hitAt },
        { tool: "item", ok: true, summary: ru ? "Получено: Волчья шкура" : "Gained: Wolf pelt" }, { tool: "resource", ok: true, summary: ru ? "Хиты: 14 → 9 из 18 (укус)" : "HP: 14 → 9 of 18 (the bite)" }] }),
    // A miss («2 + 8 = 10» against AC 13).
    turn("miss", { checks: [check({ id: "c2", dice: [2], kept: 2, total: 10, success: false, reason: ru ? "Удар мечом" : "Melee attack" })] }),
    // A natural 20 in the fight: the damage line names only the total (no faces invented).
    turn("crit", { checks: [check({ id: "c3", dice: [20], kept: 20, total: 28, success: true, natural: "crit", reason: ru ? "Атака: Вожак" : "Attack: the pack leader" })],
      changes: [{ tool: "combat", ok: true, summary: ru ? "Bren Hollow → Вожак: 28 против КД 14 · попал, крит!, 16 урона" : "Bren Hollow → the pack leader: 28 vs AC 14 · hit, crit!, 16 damage" }] }),
    // A skill with advantage and the DC hidden; a save that fails on a natural 1; a d8 dagger hit (one die: the face is on record).
    turn("skill", { checks: [check({ id: "c4", kind: "skill", dice: [6, 15], kept: 15, modifier: 4, total: 19, success: true, dc: null, advantage: "advantage", reason: ru ? "Скрытность" : "Stealth",
      addends: [{ source: "Dexterity", value: 2, kind: "sheet" }, { source: "Proficiency", value: 2, kind: "sheet" }] })] }),
    turn("save", { checks: [check({ id: "c5", kind: "save", dice: [1], kept: 1, modifier: 1, total: 2, success: false, natural: "fumble", dc: 12, reason: ru ? "Спасбросок Телосложения" : "Constitution save",
      addends: [{ source: "Constitution", value: 1, kind: "sheet" }] })], changes: [{ tool: "money", ok: true, summary: ru ? "−3 зм → Марта" : "−3 gp → Marta" }] }),
    turn("dagger", { checks: [{ ...check({ id: "c6", actorId: "preview-tamsin", actorName: "Tamsin", reason: ru ? "Кинжал" : "Dagger", modifier: 5, total: 19, dice: [14], kept: 14,
      addends: [{ source: "Dexterity", value: 3, kind: "sheet" }, { source: "Proficiency", value: 2, kind: "sheet" }] }), damage: { formula: "1d4+3", total: 6 } } as VisibleCheck],
      changes: [{ tool: "roll", ok: true, summary: `Tamsin: ${ru ? "Кинжал" : "Dagger"}: 19 — ${ru ? "получилось · урон 6" : "success · damage 6"}` }] }),
  ];
}

export function CardsPreview({ lang, sheet }: { lang: "ru" | "en"; sheet: "cards" | "picture" }) {
  const { setLanguage } = useLanguage();
  useEffect(() => setLanguage(lang), [lang, setLanguage]);
  const c = useCopy();
  const ru = lang === "ru";
  const words = useMemo(() => ({ sheet: ru ? "лист и снаряжение" : "sheet and gear", formula: ru ? "формула" : "formula", cap: ru ? "предел бонусов" : "bonus cap" }), [ru]);
  const turns = useMemo(() => samples(ru), [ru]);
  if (sheet === "picture") {
    // The cards at the picture's edge, the toast and a speech line, over a painted inn (16:9, 1120 × 630).
    const cards = turnCards(turns[0], { heroId: HERO, words });
    const lines = speechLinesOf(ru ? "Марта вытирает стойку.\n— Две монеты за комнату, и ни медяком меньше, путник с южной дороги." : "Marta wipes the bar. “Two coins for the room, and not a copper less, traveller from the south road,” she says.",
      [{ key: "marta", name: ru ? "Марта" : "Marta", side: "other", x: 0.32, y: 0.52 }]);
    return (
      <main style={{ padding: 16, background: "#0d0c0b", minHeight: "100vh" }} data-testid="cards-preview">
        <div style={{ position: "relative", width: 1120, height: 630, overflow: "hidden", border: "1px solid #6b5535", borderRadius: 10 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/preview/live2d/greywater/inn.jpg" alt="" style={{ position: "absolute", inset: 0, width: "100%", height: "100%", objectFit: "cover" }} />
          <SpeechLines lines={lines} turnKey="preview" place={(line) => placeOnPicture(line, { width: 1120, height: 630 }, 16 / 9)} />
          <TurnToast toast={{ key: "preview", name: "Bren" }} />
          <div style={{ position: "absolute", right: 10, bottom: 10, display: "flex", maxHeight: 560 }}><SurfaceCards cards={cards} onClose={() => {}} /></div>
        </div>
      </main>
    );
  }
  return (
    <main style={{ padding: 16, background: "#0d0c0b", minHeight: "100vh", color: "#efe6d4" }} data-testid="cards-preview">
      <h1 style={{ margin: "0 0 12px", fontFamily: "var(--f-display)", fontSize: 22 }}>{c("Карточки броска и кости", "Roll cards and dice")}</h1>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, alignItems: "flex-start" }}>
        {turns.map((row) => <div key={row.id} style={{ width: 280 }}><SurfaceCards cards={turnCards(row, { heroId: HERO, words })} /></div>)}
      </div>
      <div style={{ display: "flex", gap: 18, marginTop: 18, alignItems: "center", flexWrap: "wrap" }} data-testid="dice-row">
        {DIE_SIDES.map((sides) => (
          <figure key={sides} style={{ margin: 0, display: "grid", justifyItems: "center", gap: 4 }}>
            <DieFace sides={sides} value={sides} size={72} />
            <figcaption style={{ fontSize: 13, color: "#cbbfa6" }}>d{sides}</figcaption>
          </figure>
        ))}
        <figure style={{ margin: 0, display: "grid", justifyItems: "center", gap: 4 }}>
          <span className={k.dice}><DieFace sides={20} value={20} size={72} tone="crit" /></span>
          <figcaption style={{ fontSize: 13, color: "#cbbfa6" }}>{c("чистая 20", "natural 20")}</figcaption>
        </figure>
        <figure style={{ margin: 0, display: "grid", justifyItems: "center", gap: 4 }}>
          <DieFace sides={20} value={1} size={72} tone="fumble" />
          <figcaption style={{ fontSize: 13, color: "#cbbfa6" }}>{c("чистая 1", "natural 1")}</figcaption>
        </figure>
      </div>
    </main>
  );
}
