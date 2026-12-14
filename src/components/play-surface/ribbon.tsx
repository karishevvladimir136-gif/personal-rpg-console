"use client";

import Link from "next/link";
import { useEffect, useRef, type ReactNode } from "react";
import type { PublicTurn } from "@/lib/gameplay/contracts";
import { SURFACE_LAYOUTS, type SurfaceLayout } from "@/lib/ui/world-style-prefs";
import { GameplayTurn } from "../gameplay-turn";
import { useCopy } from "../registry/primitives";
import s from "./play-surface.module.css";

// MERGE_PLAY_2 amendment 7 (docs/TWO_HANDS.md §6 item 1): the reply's home — a column beside the picture (desktop:
// right; phone: below) one book-line wide. The world clock heads it; the current turn streams at its top (the box's own
// turn, the same composer as the text screen); the saved turns scroll down under it; the box docks at its foot. The
// picture is never covered and the text never hidden. The order is CSS (play-surface.module.css): the composer's own
// parts are laid into the ribbon's column, so one composer keeps one draft, one send and one stream.
// VIEWS_1 Part 2 item 6: the ribbon reads with time, as Classic does — the opening first (bug 8), the saved turns oldest
// to newest, then the current turn, its choices and the box at the foot; it scrolls to the latest turn and stays there
// while it streams (unless the reader has scrolled up).

export function Ribbon({ clock, head, lead, history, children, campaignId, companionRolls, topKey, opening = null }: {
  clock: string | null;
  /** MERGE_PLAY_2B: what the ribbon shows first under its head (the initiative card at a fight's start). */
  lead?: ReactNode;
  /** The ribbon head's controls (the page flip, the layout slider). */
  head?: ReactNode;
  history: readonly PublicTurn[];
  /** The docked box (its turn on top, its form at the foot). */
  children: ReactNode;
  campaignId: string;
  companionRolls: "dm" | "player";
  /** The current turn: when a new one starts, the ribbon scrolls to its foot to show it streaming in. */
  topKey: string | null;
  /** VIEWS_1 (bug 8): the approved opening, the ribbon's first entry. */
  opening?: ReactNode;
}) {
  const c = useCopy();
  const ref = useRef<HTMLElement>(null);
  // pinned to the latest while the reader is at the foot; a scroll up unpins until they come back down
  const pinned = useRef(true);
  const toFoot = () => { const element = ref.current; if (element) element.scrollTop = element.scrollHeight; };
  useEffect(() => { pinned.current = true; toFoot(); }, [topKey]);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof MutationObserver === "undefined") return;
    const observer = new MutationObserver(() => { if (pinned.current) toFoot(); });
    observer.observe(element, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, []);
  const chronological = [...history].reverse();
  return (
    <aside ref={ref} className={s.ribbon} data-testid="ribbon" data-order="chronological" aria-label={c("Ответ ведущего", "The DM's reply")}
      onScroll={(event) => { const element = event.currentTarget; pinned.current = element.scrollHeight - element.scrollTop - element.clientHeight < 80; }}>
      <div className={s.ribbonHead}>
        <span className={s.clock} data-testid="ribbon-clock">{clock ?? ""}</span>
        <span className={s.spacer} />
        {head}
      </div>
      {(opening || chronological.length > 0) && (
        <div className={s.history} data-testid="ribbon-history" role="log" aria-label={c("Ходы раньше", "Earlier turns")}>
          {chronological.length > 0 && <Link className={s.historyMore} href={`/campaigns/${encodeURIComponent(campaignId)}/journal`}>{c("Весь журнал", "The whole journal")}</Link>}
          {opening && <div className={s.opening} data-testid="ribbon-opening">{opening}</div>}
          {chronological.map((turn) => (
            <div key={turn.id} className={`session-saved-turn ${s.historyTurn}`} data-history-turn={turn.id}>
              <GameplayTurn turn={turn} busy onCommand={() => {}} onSaved={async () => {}} companionRolls={companionRolls} />
            </div>
          ))}
        </div>
      )}
      {lead && <div className={s.lead}>{lead}</div>}
      {children}
    </aside>
  );
}

/** §6 item 4: the layout slider — 2D (picture 70 / ribbon 30), hybrid (50 / 50), classic (the play screen as it is), and
 * (VIEWS_1 Part 5) story (the story column in the middle, the rail at the right). The
 * TWO_HANDS_1 checks press `surface-toggle` for «Text only» and again to come back: on the surface it is the classic
 * stop, on the classic screen the stop that returns to the surface. */
export function LayoutSlider({ layout, onChange, back = "2d" }: { layout: SurfaceLayout; onChange: (next: SurfaceLayout) => void; back?: Exclude<SurfaceLayout, "classic"> }) {
  const c = useCopy();
  const words: Record<SurfaceLayout, string> = { "2d": "2D", hybrid: c("Пополам", "Hybrid"), classic: c("Текст", "Classic"), story: c("История", "Story") };
  const hints: Record<SurfaceLayout, string> = {
    "2d": c("Картина 70 %, лента ответа 30 %", "Picture 70%, the reply's ribbon 30%"),
    hybrid: c("Картина и лента пополам", "Picture and ribbon half and half"),
    classic: c("Только текст: игровой экран как раньше", "Text only: the play screen as it was"),
    story: c("Сцена, план, отряд и рассказ ведущего", "Scene, plan, party and the DM’s story"),
  };
  const toggle = (option: SurfaceLayout) => (layout === "classic" ? option === back : option === "classic");
  return (
    <div className={s.slider} role="group" aria-label={c("Раскладка экрана", "Screen layout")} data-testid="layout-slider" data-layout={layout}>
      {layout === "story" && <select className={s.mobileLayout} aria-label={c("Раскладка экрана", "Screen layout")} value={layout}
        onChange={(event) => onChange(event.currentTarget.value as SurfaceLayout)}>
        {SURFACE_LAYOUTS.map((id) => <option key={id} value={id}>{words[id]}</option>)}
      </select>}
      {SURFACE_LAYOUTS.map((option) => (
        <button key={option} type="button" title={hints[option]} data-layout-option={option}
          data-testid={toggle(option) ? "surface-toggle" : undefined} aria-pressed={layout === option} onClick={() => onChange(option)}>
          {words[option]}
        </button>
      ))}
    </div>
  );
}
