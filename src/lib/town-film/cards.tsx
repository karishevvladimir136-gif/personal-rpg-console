"use client";

// TOWN_FILM_1 Part 1 item 1: the cards over the town, in the sheet's type (the registry's display face for titles, its
// body face for captions and the citizens' words, its mono face for cycles and numbers): a title (≥ 72 px at 1080p), a
// caption (≥ 36 px), a quote (the citizen's words, verbatim, by name and cycle), a counter (the hall's objections as they
// came, one name and number at a time), a strip (a row of small cards revealed one by one), a black card, and an insert
// (a picture painted from the citizens' words, labelled so on screen). Each card fades in and out by the script's times.
import type { CSSProperties } from "react";
import { cardAlpha, excerptOf, itemsShown, sentencesOf, type FilmCard, type FilmItem, type FilmShot } from "./script";
import s from "./film.module.css";

export type HallObjection = { seq: number; cycle: number; by: string; number: number; text: string; articles: number[]; groundsInWords?: string[] };
/** An objection's first sentence that speaks of the ban (else its first), verbatim, «…» where anything is left out. */
const firstSentence = (text: string) => {
  const i = sentencesOf(text).findIndex((x) => /\b(ban|prohibit|restriction|notice|object)/i.test(x));
  return excerptOf(text, [Math.max(0, i)]);
};
const cap = (name: string) => name.charAt(0).toUpperCase() + name.slice(1);
const groundsLine = (o: HallObjection) => (o.articles.length ? `Articles ${o.articles.join(" and ")}` : (o.groundsInWords ?? []).map((w) => w.replace(/ \(.+\)$/, "")).join(" · ") || "—");

export function FilmCards({ shot, local, objections, titleBackground }: { shot: FilmShot; local: number; objections: HallObjection[] | null; titleBackground?: string | null }) {
  return (
    <>
      {(shot.cards ?? []).map((card, i) => {
        const alpha = cardAlpha(card, shot, local);
        if (alpha <= 0) return null;
        return <Card key={i} card={card} shot={shot} local={local} alpha={alpha} objections={objections} titleBackground={titleBackground ?? null} index={i} />;
      })}
    </>
  );
}

function Card({ card, shot, local, alpha, objections, titleBackground, index }: { card: FilmCard; shot: FilmShot; local: number; alpha: number; objections: HallObjection[] | null; titleBackground: string | null; index: number }) {
  const style: CSSProperties = { opacity: alpha };
  const pos = card.position ?? (card.kind === "title" || card.kind === "black" ? "center" : "bottom");
  const tag = { "data-card": card.kind, "data-card-index": index } as const;
  if (card.kind === "black") {
    return (
      <div className={s.black} style={style} {...tag}>
        {card.text && <div className={s.blackText}>{card.text}</div>}
        {card.lines?.map((line, i) => <div key={i} className={s.blackLine}>{line}</div>)}
        {card.sub && <div className={s.blackSub}>{card.sub}</div>}
      </div>
    );
  }
  if (card.kind === "title") {
    return (
      <div className={s.titleCard} style={{ ...style, ...(titleBackground ? { backgroundImage: `radial-gradient(ellipse at center, #0b0907c8 0%, #0b090788 70%, #0b090760 100%), url(${titleBackground})` } : {}) }} {...tag}>
        <div className={s.title}>{card.text}</div>
        {card.sub && <div className={s.titleSub}>{card.sub}</div>}
        {card.lines?.map((line, i) => <div key={i} className={s.titleLine}>{line}</div>)}
      </div>
    );
  }
  if (card.kind === "quote") {
    return (
      <div className={`${s.band} ${s[`at_${pos}`] ?? ""}`} style={style} {...tag}>
        <div className={s.quote}>«{card.text}»</div>
        <div className={s.attrib}>— {card.by}, <span className={s.mono}>c{card.cycle}</span>{card.sub ? ` · ${card.sub}` : ""}</div>
      </div>
    );
  }
  if (card.kind === "insert") {
    return (
      <div className={s.insert} style={style} {...tag}>
        {/* eslint-disable-next-line @next/next/no-img-element -- a picture painted from the citizens' words, a static preview file */}
        {card.image && <img src={card.image} alt="" />}
        <div className={s.insertLabel}>{card.label ?? "painted from their words"}</div>
        {card.text && <div className={s.insertText}>{card.text}</div>}
      </div>
    );
  }
  if (card.kind === "counter") {
    const rows = card.from === "hall.objections" && objections ? objections.filter((o) => o.cycle === (card.cycle ?? 25)) : [];
    const n = itemsShown({ ...card, items: undefined }, shot, local, rows.length);
    const latest = rows[n - 1];
    return (
      <div className={s.counter} style={style} {...tag}>
        <div className={s.counterHead}>{card.text ?? "object()"}</div>
        <div className={s.counterNumber}><span className={s.mono}>{n}</span><small> of {rows.length}</small></div>
        <ol className={s.counterList}>
          {rows.slice(0, n).map((o) => (
            <li key={o.seq} className={o === latest ? s.counterLatest : undefined}><span className={s.mono}>no. {o.number}</span> {cap(o.by)} <small>{groundsLine(o)}</small></li>
          ))}
        </ol>
        {latest && <div className={s.counterQuote}>«{firstSentence(latest.text)}» <span>— {cap(latest.by)}, <span className={s.mono}>c{latest.cycle}</span></span></div>}
      </div>
    );
  }
  if (card.kind === "strip") {
    const items: FilmItem[] = card.items ?? [];
    const n = itemsShown(card, shot, local, items.length);
    const visible = items.slice(0, n);
    const page = card.page ?? visible.length; // how many stay in view (the newest)
    const latest = visible[visible.length - 1];
    return (
      <div className={`${s.strip} ${s[`at_${pos}`] ?? ""}`} style={style} {...tag}>
        {card.text && <div className={s.stripHead}>{card.text}</div>}
        <div className={s.stripRow}>
          {visible.slice(-page).map((item, i) => (
            <div key={`${item.head}-${i}`} className={`${s.stripItem} ${item === latest ? s.stripLatest : ""}`} data-tone={item.tone ?? ""}>
              <div className={s.stripItemHead}>{item.head}</div>
              {item.text && <div className={s.stripItemText}>{item.text}</div>}
              {item.sub && <div className={s.stripItemSub}>{item.sub}</div>}
            </div>
          ))}
        </div>
        {latest?.quote && <div className={s.stripQuote}>«{latest.quote}»{latest.who && <span> — {latest.who}</span>}</div>}
      </div>
    );
  }
  // caption
  return (
    <div className={`${s.band} ${s[`at_${pos}`] ?? ""}`} style={style} {...tag}>
      {card.text && <div className={s.caption}>{card.text}</div>}
      {card.lines?.map((line, i) => <div key={i} className={s.caption}>{line}</div>)}
      {card.sub && <div className={s.captionSub}>{card.sub}</div>}
    </div>
  );
}
