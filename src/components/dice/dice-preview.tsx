"use client";

import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from "react";
import type { VisibleCheck } from "@/lib/gameplay/contracts";
import type { AskedCheck } from "@/lib/gameplay/asked-check";
import { useLanguage } from "../language-context";
import { useCopy } from "../registry/primitives";
import { GameplayCheck } from "../gameplay-dice";
import { SurfaceCards } from "../play-surface/surface-cards";
import { DEFAULT_ACCENT } from "../play-surface/surface-cards";
import type { DamageCardData, Fresh, RollCardData, TurnCard } from "../play-surface/turn-cards";
import { AskCard } from "./ask-card";
import { DieRoll } from "./die-roll";
import { sumText, TUMBLE_MS } from "./die-model";

// CHECK_TURN_1 Part 2: the dice page — every shape, the crit and the fumble, dice rolled together, the asked check before
// its roll, and the Story's card. Synthetic records only; the numbers are fixed here (nothing rolls, nothing is sent).

const HERO = "preview-hero";
const SHAPES: { sides: number; value: number }[] = [
  { sides: 4, value: 3 }, { sides: 6, value: 5 }, { sides: 8, value: 6 }, { sides: 10, value: 7 }, { sides: 12, value: 11 }, { sides: 20, value: 17 }, { sides: 100, value: 42 },
];

const check = (over: Partial<VisibleCheck>): VisibleCheck => ({
  id: "p1", kind: "skill", actorId: HERO, actorName: "Wren Ashdown", dice: [20], kept: 20, modifier: 3, total: 23, success: true, dc: null, advantage: "normal",
  difficulty: "hard", interactive: true, canReroll: false, rollNumber: 1, reason: "Persuasion: talk the gate warden round", natural: "crit",
  addends: [{ source: "Charisma", value: 1, kind: "sheet" }, { source: "Proficiency", value: 2, kind: "sheet" }], ...over,
});

const ASK: AskedCheck = {
  id: "preview-ask", actorId: HERO, actorName: "Wren Ashdown", kind: "skill", reason: "Persuasion: talk the gate warden round", skill: "Persuasion",
  difficulty: "hard", dc: null, modifier: 3, addends: [{ source: "Charisma", value: 1, kind: "sheet" }, { source: "Proficiency", value: 2, kind: "sheet" }],
  advantage: "normal", advantageReason: null, roll: { actorId: HERO, kind: "skill", skill: "Persuasion", difficulty: "hard" },
};

function Panel({ title, children, testid }: { title: string; children: ReactNode; testid?: string }) {
  return (
    <section data-testid={testid} style={{ display: "grid", gap: 10, padding: 14, border: "1px solid #3b3326", borderRadius: 12, background: "#14120f" }}>
      <h2 style={{ margin: 0, fontSize: 15, letterSpacing: "0.06em", textTransform: "uppercase", color: "#cbbfa6" }}>{title}</h2>
      {children}
    </section>
  );
}

export function DicePreview({ lang, accent }: { lang: "ru" | "en"; accent: string | null }) {
  const { setLanguage } = useLanguage();
  useEffect(() => setLanguage(lang), [lang, setLanguage]);
  const c = useCopy();
  const ru = lang === "ru";
  // «Roll all» throws the shapes again: each throw is a new key, so each tumbles once
  const [throwN, setThrowN] = useState(0);
  const [shapesRolling, setShapesRolling] = useState(false);
  useEffect(() => {
    if (!shapesRolling) return;
    const timer = window.setTimeout(() => setShapesRolling(false), TUMBLE_MS);
    return () => window.clearTimeout(timer);
  }, [shapesRolling, throwN]);
  const [asked, setAsked] = useState(false);
  const surface = useMemo((): TurnCard[] => [
    { kind: "roll", key: `preview-roll-${throwN}`, checkId: "s1", actorId: HERO, actorName: "Wren Ashdown", initials: "WA", hero: true, checkKind: "skill",
      title: ru ? "Убеждение" : "Persuasion", die: { sides: 20, value: 20, other: null }, modifier: 3, total: 23, target: null, bonuses: [{ source: ru ? "Харизма" : "Charisma", value: 1 }, { source: ru ? "Мастерство" : "Proficiency", value: 2 }],
      sumLine: sumText([20], 3, 23), verdict: "success", natural: "crit", difficulty: "hard", fresh: true } as RollCardData & Fresh,
    { kind: "damage", key: `preview-damage-${throwN}`, checkId: "s2", actorName: "Wren Ashdown", total: 14, critical: false,
      faces: [{ sides: 6, value: 4 }, { sides: 6, value: 2 }, { sides: 6, value: 6 }, { sides: 6, value: 1 }], modifier: 1, sumLine: "4 + 2 + 6 + 1 + 1 = 14", damageType: null, fresh: true } as DamageCardData & Fresh,
  ], [ru, throwN]);
  const page: CSSProperties = { padding: 18, background: "#0d0c0b", minHeight: "100vh", color: "#efe6d4", display: "grid", gap: 16, alignContent: "start",
    ...(accent ? { "--card-accent": accent } : { "--card-accent": DEFAULT_ACCENT }) } as CSSProperties;
  return (
    <main style={page} data-testid="dice-preview">
      <header style={{ display: "flex", alignItems: "baseline", gap: 14, flexWrap: "wrap" }}>
        <h1 style={{ margin: 0, fontSize: 22 }}>{c("Кости", "Dice")}</h1>
        <button type="button" data-testid="roll-all" onClick={() => { setThrowN((n) => n + 1); setShapesRolling(true); }}
          style={{ padding: "6px 12px", borderRadius: 8, border: "1px solid #6b5535", background: "#1d1914", color: "#efe6d4", cursor: "pointer" }}>{c("Бросить все", "Roll them all")}</button>
        <small style={{ color: "#a99f8a" }}>{c("Синтетика: числа заданы здесь, ничего не бросается и не отправляется.", "Synthetic: the numbers are fixed here; nothing rolls and nothing is sent.")}</small>
      </header>
      <Panel title={c("Каждая форма", "Every shape")} testid="dice-shapes">
        <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "end" }}>
          {SHAPES.map((shape) => (
            <figure key={shape.sides} style={{ margin: 0, display: "grid", justifyItems: "center", gap: 6 }} data-testid={`shape-d${shape.sides}`}>
              <DieRoll dice={[shape]} rolling={shapesRolling} size={shape.sides === 100 ? 64 : 80} />
              <figcaption style={{ fontSize: 13, color: "#cbbfa6" }}>d{shape.sides}{shape.sides === 100 ? c(" (две к10)", " (two d10s)") : ""} · {shape.value}</figcaption>
            </figure>
          ))}
          <figure style={{ margin: 0, display: "grid", justifyItems: "center", gap: 6 }} data-testid="shape-crit">
            <DieRoll dice={[{ sides: 20, value: 20 }]} rolling={shapesRolling} tone={shapesRolling ? null : "crit"} size={80} />
            <figcaption style={{ fontSize: 13, color: "#cbbfa6" }}>{c("чистая 20", "natural 20")}</figcaption>
          </figure>
          <figure style={{ margin: 0, display: "grid", justifyItems: "center", gap: 6 }} data-testid="shape-fumble">
            <DieRoll dice={[{ sides: 20, value: 1 }]} rolling={shapesRolling} tone={shapesRolling ? null : "fumble"} size={80} />
            <figcaption style={{ fontSize: 13, color: "#cbbfa6" }}>{c("чистая 1", "natural 1")}</figcaption>
          </figure>
        </div>
        <div style={{ display: "flex", gap: 20, flexWrap: "wrap", alignItems: "center" }} data-testid="dice-together">
          <DieRoll dice={[{ sides: 6, value: 4 }, { sides: 6, value: 2 }, { sides: 6, value: 6 }]} rolling={shapesRolling} tone="damage" size={60} />
          <span style={{ fontSize: 20, fontFamily: "Georgia, serif" }}>{sumText([4, 2, 6], 2, 14)}</span>
          <DieRoll dice={[{ sides: 8, value: 7 }]} rolling={shapesRolling} tone="damage" size={60} />
          <span style={{ fontSize: 20, fontFamily: "Georgia, serif" }}>{sumText([7], 3, 10)}</span>
        </div>
      </Panel>
      <div style={{ display: "flex", gap: 16, flexWrap: "wrap", alignItems: "start" }}>
        <Panel title={c("Проверка до броска", "The check before the roll")} testid="dice-ask">
          {!asked ? <AskCard ask={ASK} busy={false} onRoll={() => setAsked(true)} />
            : <div style={{ width: 360 }}><GameplayCheck key={`answer-${throwN}`} check={check({ id: `answer-${throwN}` })} ready={false} autoRoll /></div>}
          {asked && <button type="button" onClick={() => setAsked(false)} style={{ justifySelf: "start", background: "none", border: 0, color: "#cbbfa6", textDecoration: "underline", cursor: "pointer" }}>{c("снова", "again")}</button>}
        </Panel>
        <Panel title={c("Карточка в Истории", "The card in the Story")} testid="dice-story">
          <div style={{ display: "grid", gap: 12, width: 380 }}>
            <GameplayCheck check={check({ id: "story-crit", interactive: true })} ready />
            <GameplayCheck check={check({ id: "story-fumble", dice: [1], kept: 1, total: 4, success: false, natural: "fumble", difficulty: "normal", reason: ru ? "Атлетика: перелезть через стену" : "Athletics: over the wall",
              addends: [{ source: "Strength", value: 3, kind: "sheet" }], interactive: true })} ready />
            <GameplayCheck check={{ ...check({ id: "story-hit", kind: "attack", dice: [14], kept: 14, total: 19, natural: null, dc: 15, difficulty: null, reason: ru ? "Атака: короткий меч" : "Attack: shortsword", modifier: 5,
              addends: [{ source: "Dexterity", value: 3, kind: "sheet" }, { source: "Proficiency", value: 2, kind: "sheet" }], interactive: true }), damage: { formula: "1d8+3", dice: [6], modifier: 3, total: 9 } } as VisibleCheck} ready />
          </div>
        </Panel>
        {/* FIX_FROM_FLAGS_1 Part 3 (flags 9, 10): the settled cards — the owner's natural 1 on Arcana at the pit bottom
            (1 + 9 = 10 vs DC 10, the ruling folded), a natural 20, an ordinary failure. Each tumbles once on its first
            view on this device; the die replays it. */}
        <Panel title={c("Карточка после броска", "The settled card")} testid="dice-settled">
          <div style={{ display: "grid", gap: 12, width: 540 }}>
            <GameplayCheck check={check({ id: "settled-fumble", dice: [1], kept: 1, modifier: 9, total: 10, success: false, natural: "fumble", dc: 10, difficulty: "normal",
              reason: ru ? "Магия: что-то не так в воздухе" : "Arcana: something wrong in the air", actorName: "Ysolde Marr", interactive: false,
              addends: [{ source: "Arcana", value: 9, kind: "sheet" }] })} ready={false}
              ruling={{ check: ru ? "Магия, обычная: заклинания «Обнаружение магии» у тебя нет — только выучка" : "Arcana, normal: you have no spell for this — training only",
                cost: ru ? "несколько вдохов с закрытыми глазами" : "a few breaths with your eyes shut", ceiling: ru ? "направление и чувство, не что это" : "a direction and a feeling, not what it is" }} />
            <GameplayCheck check={check({ id: "settled-crit", dc: 15, interactive: false })} ready={false} />
            <GameplayCheck check={check({ id: "settled-fail", dice: [8], kept: 8, modifier: 2, total: 10, success: false, natural: null, dc: 12, difficulty: "normal", interactive: false,
              reason: ru ? "История: бронзовая табличка у рынка" : "History: the bronze plate by the market door", actorName: "Ysolde Marr", addends: [{ source: "History", value: 2, kind: "sheet" }] })} ready={false} />
          </div>
        </Panel>
        <Panel title={c("Карточки у картины", "The cards at the picture")} testid="dice-surface">
          <div style={{ width: 300 }}><SurfaceCards key={throwN} cards={surface} accent={accent} /></div>
        </Panel>
      </div>
    </main>
  );
}
