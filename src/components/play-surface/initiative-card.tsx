"use client";

import type { CSSProperties } from "react";
import { DieFace } from "./die-face";
import { signedModifier, type InitiativeEntry } from "./initiative-cards";
import k from "./surface-cards.module.css";

// MERGE_PLAY_2B Part 2 item 4 (EFFECTS_1 amendment 2): the initiative card at a fight's start, in the ribbon, once — one
// card per combatant in order (the order number, the portrait or the figure, the d20 with its modifier badge and
// «= total»), party in the party colour, foes in the foe colour; folded, the fight's order lives on as EFFECTS_1's
// turn-order row along the picture's top. Reduced motion: the dice do not roll in.

const FOE = "#c0452f", PARTY = "#3a9b93", OTHER = "#8f8573";

/** The figure where the fighter has no portrait: a small standing silhouette in the side's colour. */
function Figure({ colour, initials }: { colour: string; initials: string }) {
  return (
    <svg className={k.initFigure} viewBox="0 0 32 40" width={30} height={38} aria-hidden="true">
      <ellipse cx="16" cy="37" rx="10" ry="2.5" fill="#0008" />
      <path d="M7 36 L8 22 Q16 17 24 22 L25 36 Z" fill={colour} />
      <circle cx="16" cy="12" r="7" fill="#d9c4a4" stroke="#0006" strokeWidth="1" />
      <text x="16" y="31" textAnchor="middle" fontSize="8" fontWeight="700" fill="#f6efe0">{initials}</text>
    </svg>
  );
}

export function InitiativeCard({ entries, sideColors, reduced = false, ru, onFold }: {
  entries: readonly InitiativeEntry[]; sideColors?: { party: string; foe: string } | null; reduced?: boolean; ru: boolean; onFold?: () => void;
}) {
  if (!entries.length) return null;
  const colourOf = (side: InitiativeEntry["side"]) => side === "party" ? sideColors?.party ?? PARTY : side === "foe" ? sideColors?.foe ?? FOE : OTHER;
  return (
    <section className={k.initiative} data-testid="initiative-card" data-reduced={reduced ? "1" : "0"} aria-label={ru ? "Инициатива" : "Initiative"}>
      <header className={k.initHead}>
        <b>{ru ? "Инициатива" : "Initiative"}</b>
        {onFold && <button type="button" className={k.initFold} data-testid="initiative-fold" onClick={onFold} aria-label={ru ? "Свернуть в ряд очерёдности" : "Fold into the turn order row"}>▴</button>}
      </header>
      <ol className={k.initList}>
        {entries.map((row) => (
          <li key={row.participantId} className={k.initRow} data-side={row.side} data-hero={row.hero ? "1" : "0"} data-total={row.total ?? ""} data-die={row.die ?? ""}
            style={{ "--init-side": colourOf(row.side), "--init-delay": `${(row.order - 1) * 110}ms` } as CSSProperties}>
            <b className={k.initOrder}>{row.order}</b>
            <span className={k.initToken}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {row.portrait ? <img src={row.portrait} alt="" /> : <Figure colour={colourOf(row.side)} initials={row.initials} />}
            </span>
            <span className={k.initName}>{row.name}</span>
            <span className={k.initDie}>
              <DieFace sides={20} value={row.die} size={34} />
              {row.modifier !== null && <i className={k.initBadge} title={ru ? "модификатор" : "modifier"}>{signedModifier(row.modifier)}</i>}
            </span>
            <b className={k.initTotal}>{row.total === null ? "—" : `= ${row.total}`}</b>
          </li>
        ))}
      </ol>
    </section>
  );
}
