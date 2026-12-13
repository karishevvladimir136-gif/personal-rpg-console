"use client";

import { useCallback, useEffect, useId, useState, type CSSProperties } from "react";
import { dieGlyph, pointsAttr } from "../play-surface/dice-glyphs";
import { expandDice, TUMBLE_MS, TUMBLE_STEP_MS, tumbleFace, type RolledDie } from "./die-model";
import d from "./die-roll.module.css";

// CHECK_TURN_1 Part 2: the die as an object — one component, SVG and CSS, no library. Each die is drawn by its own shape
// (dice-glyphs.ts: d4 tetrahedron, d6 cube, d8, d10, d12, d20; a d100 is two d10s, tens and units), in the campaign's
// palette (`--card-accent`), the number large. It tumbles for TUMBLE_MS (600–900 ms) and settles on the server's number;
// several dice of one formula roll together; a natural 20 glows. `prefers-reduced-motion` gets the settled die at once.
// Nothing here rolls: the number is the record's.

/** Dice that tumbled once on this page stay settled when their card is drawn again (a re-render, the Story re-opened). */
const tumbled = new Set<string>();

/** When this page opened: a roll whose turn began before it is read back settled (a reload never re-throws a die). */
const pageOpenedAt = typeof window === "undefined" ? 0 : Date.now();
/** Whether a turn began after this page opened (the page watched its roll come); a few seconds of slack for the clock. */
export const arrivedOnPage = (createdAt: string | null | undefined) =>
  typeof window !== "undefined" && !!createdAt && (Date.parse(createdAt) || 0) > pageOpenedAt - 3000;

export const reducedMotion = () => typeof window !== "undefined" && !!window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

/** The tumble of a card's dice: `roll()` starts it (once per key on this page; never with reduced motion); `auto` rolls
 * at the first mount. `rolling` is true for TUMBLE_MS. */
export function useTumble(key: string, auto: boolean): { rolling: boolean; roll: () => void } {
  const [rollingKey, setRollingKey] = useState<string | null>(null);
  const roll = useCallback(() => {
    if (tumbled.has(key)) return;
    tumbled.add(key);
    if (!reducedMotion()) setRollingKey(key);
  }, [key]);
  useEffect(() => {
    if (!auto || tumbled.has(key)) return;
    const frame = window.requestAnimationFrame(roll);
    return () => window.cancelAnimationFrame(frame);
  }, [auto, key, roll]);
  useEffect(() => {
    if (rollingKey !== key) return;
    const timer = window.setTimeout(() => setRollingKey(null), TUMBLE_MS);
    return () => window.clearTimeout(timer);
  }, [rollingKey, key]);
  return { rolling: rollingKey === key, roll };
}

export type DieTone = "crit" | "fumble" | "damage" | "dropped" | null;

/** One die: its shape, its edges, its number on the front face. A size with no shape is a plate. */
function OneDie({ sides, label, size, index, tone }: { sides: number | null; label: string; size: number; index: number; tone: DieTone }) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const glyph = dieGlyph(sides);
  const style = { "--i": index, width: size, height: size } as CSSProperties;
  if (!glyph) return <span className={d.plate} data-tone={tone ?? undefined} style={{ ...style, fontSize: Math.max(13, Math.round(size * 0.42)) }}>{label}</span>;
  // FIX_FROM_FLAGS_1 Part 3 (flag 9): the number large and centred in the front face
  const fontSize = Math.max((13 * 100) / size, glyph.label.size * 1.3 + 8 - (label.length > 1 ? 8 : 0));
  // FIX_FROM_FLAGS_1 Part 3 (flag 9): the die as a lit object — the body shaded from a light at the upper left (a radial
  // gradient in the die's ink), a rim round its outline, a soft highlight; a natural 20 or 1 lit in its own colour
  const lit = `${gradientId}-lit`, shine = `${gradientId}-shine`;
  return (
    <svg className={d.die} data-sides={sides === 100 ? 10 : glyph.sides} data-tone={tone ?? undefined} viewBox="0 0 100 100" style={style} aria-hidden="true">
      <defs>
        <radialGradient id={lit} cx="34%" cy="26%" r="82%">
          <stop offset="0%" style={{ stopColor: "var(--die-hi)" }} />
          <stop offset="52%" style={{ stopColor: "var(--die-mid)" }} />
          <stop offset="100%" style={{ stopColor: "var(--die-low)" }} />
        </radialGradient>
        <radialGradient id={shine} cx="36%" cy="24%" r="34%">
          <stop offset="0%" stopColor="#fff8e6" stopOpacity="0.42" />
          <stop offset="100%" stopColor="#fff8e6" stopOpacity="0" />
        </radialGradient>
      </defs>
      <polygon className={d.rim} points={pointsAttr(glyph.outline)} />
      <polygon className={d.body} points={pointsAttr(glyph.outline)} fill={`url(#${lit})`} />
      <polygon className={d.shine} points={pointsAttr(glyph.outline)} fill={`url(#${shine})`} />
      {glyph.facets.map((line, at) => <polyline key={at} className={d.edge} points={pointsAttr(line)} />)}
      <text className={d.number} x={glyph.label.x} y={glyph.label.y - 0.35 * (glyph.label.size + 6)} fontSize={fontSize} textAnchor="middle" dominantBaseline="central">{label}</text>
    </svg>
  );
}

/** The dice of one roll, together: each in its shape, tumbling while `rolling`, then the record's numbers. `dropped`: the
 * index of the die an advantage or a disadvantage roll did not keep (drawn smaller and dim). */
export function DieRoll({ dice, rolling = false, waiting = false, tone = null, size = 76, dropped = null, label }: {
  /** `waiting`: thrown, the server's number not here yet — the dice keep turning until it comes (the Ask card's Roll). */
  dice: readonly RolledDie[]; rolling?: boolean; waiting?: boolean; tone?: DieTone; size?: number; dropped?: number | null; label?: string;
}) {
  const turning = rolling || waiting;
  const faces = expandDice(dice);
  const [step, setStep] = useState(0);
  useEffect(() => {
    if (!turning) return;
    const timer = window.setInterval(() => setStep((value) => value + 1), TUMBLE_STEP_MS);
    return () => window.clearInterval(timer);
  }, [turning]);
  const each = faces.length > 6 ? Math.round(size * 0.55) : faces.length > 3 ? Math.round(size * 0.68) : faces.length > 1 ? Math.round(size * 0.82) : size;
  return (
    <span className={d.dice} data-rolling={rolling ? "1" : undefined} data-waiting={waiting && !rolling ? "1" : undefined} data-tone={tone ?? undefined} data-count={faces.length} data-testid="die-roll"
      role="img" aria-label={label ?? faces.map((face) => face.label).join(" + ")}>
      {faces.map((face, index) => (
        <OneDie key={index} sides={face.sides} index={index} size={index === dropped ? Math.round(each * 0.6) : each}
          label={turning ? String(tumbleFace(face.sides, step, index)) : face.label}
          tone={index === dropped ? "dropped" : tone} />
      ))}
    </span>
  );
}
