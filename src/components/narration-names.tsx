"use client";

import Link from "next/link";
import { createContext, useContext, useMemo, type ReactNode } from "react";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import { codexAnchor, linkNames, type NamedThing } from "@/lib/ui/link-names";
import { speakerOf } from "./play-surface/ribbon-model";
import { useSubjectImage } from "./registry/primitives";
import s from "./play-surface/play-surface.module.css";
import type { SceneName } from "@/lib/ui/scene-action";

export interface SceneFocus {
  names: readonly SceneName[];
  active: string | null;
  select: (key: string) => void;
  hover: (key: string | null) => void;
}
export const StoryFocus = createContext<SceneFocus | null>(null);

/** Only the scene's published names are eligible. Leave codex links in other layouts intact. */
function InScene({ text }: { text: string }) {
  const focus = useContext(StoryFocus);
  const candidates = useMemo(() => focus?.names.map((row) => ({ kind: "item" as const, id: row.key, name: row.name })) ?? [], [focus?.names]);
  if (!focus || !candidates.length) return text;
  return <>{linkNames(text, candidates).map(({ text: value, link }, i) => link ?
    <button key={i} type="button" className={s.focusWord} aria-pressed={focus.active === link.id}
      onPointerEnter={() => focus.hover(link.id)} onPointerLeave={() => focus.hover(null)}
      onFocus={() => focus.hover(link.id)} onBlur={() => focus.hover(null)}
      onClick={() => focus.select(link.id)}>{value}</button> : value)}</>;
}

// MERGE_PLAY_2B amendments 12 and 14: in the play surface's ribbon, the names in the narration link to their records (a
// person's, a place's or a named thing's name → its codex card) and a companion's spoken line carries the companion's
// avatar chip. The ribbon provides the names; the story text reads them (turn-timeline.tsx). Without a provider — the
// journal — the text is plain, as before.
// WIZARD_POLISH_1 item 11: every line of speech carries its speaker's face (the record's portrait, else the initials disc)
// — a companion, any person on record, the hero — and the name in the text stays linked to the record; in every layout
// (2D, hybrid and story through the play surface, classic through the classic screen's own provider), the opening too.

export type NarrationNames = { campaignId: string; things: NamedThing[]; speakers: { id: string; name: string }[] };
const NamesContext = createContext<NarrationNames | null>(null);

/** The ribbon's names from the record: the people (not the hero), the places the hero knows, the things that matter (magic,
 * relics, story things, a thing with a rule) — generic gear would link every «rope». The speakers: the hero, the companions
 * and every other person on record (the hero is named too, so the hero's own line is never put on the one named before). */
export function namesOf(data: CampaignSnapshot, heroId: string | null, companionIds: readonly string[]): NarrationNames {
  const people = data.entities.filter((row) => row.id !== heroId && (row.kind === "npc" || row.kind === "companion"));
  const places = data.locations.filter((row) => row.status !== "rumored");
  const things = data.items.filter((row) => row.quantity > 0 && (row.rarity === "magic" || row.rarity === "relic" || row.rarity === "story"
    || !!(row.detail as { rule?: unknown } | undefined)?.rule));
  return {
    campaignId: data.campaign.id,
    things: [...people.map((row) => ({ kind: "entity" as const, id: row.id, name: row.name })), ...places.map((row) => ({ kind: "location" as const, id: row.id, name: row.name })),
      ...things.map((row) => ({ kind: "item" as const, id: row.id, name: row.name }))],
    speakers: [...data.entities.filter((row) => row.id === heroId), ...people.filter((row) => companionIds.includes(row.id)),
      ...people.filter((row) => !companionIds.includes(row.id))].map((row) => ({ id: row.id, name: row.name })),
  };
}

export function NarrationNamesProvider({ data, heroId, companionIds, children }: { data: CampaignSnapshot; heroId: string | null; companionIds: readonly string[]; children: ReactNode }) {
  const key = companionIds.join(",");
  // eslint-disable-next-line react-hooks/exhaustive-deps -- the same companions (by id) are the same names
  const names = useMemo(() => namesOf(data, heroId, companionIds), [data, heroId, key]);
  return <NamesContext.Provider value={names}>{children}</NamesContext.Provider>;
}

/** The names given directly (the previews; the play surface reads them from the record with NarrationNamesProvider). */
export function NarrationNamesValue({ value, children }: { value: NarrationNames; children: ReactNode }) {
  return <NamesContext.Provider value={value}>{children}</NamesContext.Provider>;
}

/** The story text with its names linked and each spoken line chipped with its speaker, when a provider gives the names;
 * plain otherwise. */
export function StoryText({ text }: { text: string }) {
  const names = useContext(NamesContext);
  const focus = useContext(StoryFocus);
  if (!names) return <>{text}</>;
  return (
    <>
      {storyPieces(text, names.speakers).map(({ piece, speaker }, index) => {
        if (/^\n+$/u.test(piece) || !piece) return piece;
        return (
          <span key={index} data-testid="story-paragraph" data-speaker={speaker?.id ?? undefined}>
            {speaker && <SpeakerChip id={speaker.id} name={speaker.name} />}
            {linkNames(piece, names.things).map((segment, at) => {
              const target = segment.link?.kind === "entity" ? focus?.names.find((row) => row.entityId === segment.link?.id) : null;
              if (focus && target) return <button key={at} type="button" className={s.focusWord}
                aria-pressed={focus.active === target.key} onClick={() => focus.select(target.key)}
                onPointerEnter={() => focus.hover(target.key)} onPointerLeave={() => focus.hover(null)}
                onFocus={() => focus.hover(target.key)} onBlur={() => focus.hover(null)}>{segment.text}</button>;
              return segment.link
              ? <Link key={at} className={s.nameLink} data-testid="name-link" data-link={`${segment.link.kind}:${segment.link.id}`}
                href={`/campaigns/${encodeURIComponent(names.campaignId)}/codex#${codexAnchor(segment.link)}`}>{segment.text}</Link>
              : <InScene key={at} text={segment.text} />;
            })}
          </span>
        );
      })}
    </>
  );
}

/** The text's paragraphs (the line breaks kept between them) with each one's speaker among the people. */
export function storyPieces<T extends { id: string; name: string }>(text: string, people: readonly T[]): { piece: string; speaker: T | null }[] {
  let previous = "";
  return text.split(/(\n+)/u).map((piece) => {
    if (/^\n+$/u.test(piece) || !piece) return { piece, speaker: null };
    const speaker = speakerOf(piece, previous, people);
    previous = piece;
    return { piece, speaker };
  });
}

function SpeakerChip({ id, name }: { id: string; name: string }) {
  const image = useSubjectImage({ kind: "entity", id });
  const initials = name.split(/\s+/u).map((word) => word[0] ?? "").join("").slice(0, 2).toUpperCase();
  return (
    <span className={s.speaker} data-testid="speaker-chip" title={name} aria-label={name}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {image.url ? <img src={image.url} alt="" /> : initials}
    </span>
  );
}
