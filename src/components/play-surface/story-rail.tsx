"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Save } from "lucide-react";
import type { CampaignSnapshot, Entity } from "@/lib/persistence/contracts";
import type { PlaySnapshot } from "@/lib/gameplay/contracts";
import type { DmNarration } from "@/lib/gameplay/dm-loop/options";
import { loadDmSettings, saveDmSettings, type DmSettings } from "@/lib/gameplay/dm-settings-client";
import { companionAttitude, heroOf, partyOf } from "@/lib/ui/campaign-view";
import { dmModelLabel } from "../registry/shell";
import { Gauge, useCopy } from "../registry/primitives";
import s from "./play-surface.module.css";

// VIEWS_1 Part 5 (item 12a), the «Story» layout: the rail at the right — the place from above (the surface's own picture
// box, mounted in the rail), the scene's thumbnail that opens it, the party's cards — and the small toolbar under the
// input card in the story column (the DM model chip, the register chip, «Continue»). Nothing here is on record but the
// register, which is the DM option the settings screen already saves (options.narration); «Continue» is a turn sent
// as the player's own words.

/** The scene's thumbnail: the painting when the place has one, else a word that the sketch opens. */
export function SceneThumb({ picture, title, painting, disabled, onOpen, markers = [] }: {
  picture: { url: string; width: number; height: number } | null;
  title: string;
  /** The painting was asked and has not landed yet. */
  painting: boolean;
  disabled: boolean;
  onOpen: () => void;
  /** MAPS_2 Part 1: the place's things on the painting, where the pins pass found them (a hollow mark: «approx.»). */
  markers?: readonly { key: string; label: string; x: number; y: number; approximate: boolean }[];
}) {
  const c = useCopy();
  return (
    <button type="button" className={s.sceneThumb} data-testid="scene-thumb" data-painted={picture ? "1" : "0"} disabled={disabled} onClick={onOpen}
      aria-label={c(`Открыть сцену: ${title}`, `Open the scene: ${title}`)} style={{ aspectRatio: picture ? `${picture.width} / ${picture.height}` : "16 / 9" }}>
      {picture
        // eslint-disable-next-line @next/next/no-img-element -- the place's painting through the lifecycle's own door
        ? <img src={picture.url} alt="" draggable={false} />
        : <span className={s.thumbWait}>{painting ? c("Картина рисуется — пока набросок", "The painting is on its way — the sketch for now") : c("Набросок места", "The place's sketch")}</span>}
      {picture && markers.map((row) => (
        <span key={row.key} className={s.thumbMark} data-thumb-mark={row.key} data-approx={row.approximate ? "1" : "0"} title={row.approximate ? `${row.label} · ${c("примерно", "approx.")}` : row.label}
          style={{ left: `${(row.x * 100).toFixed(2)}%`, top: `${(row.y * 100).toFixed(2)}%` }} aria-hidden="true" />
      ))}
      <span className={s.thumbLabel}>{c("Сцена", "Scene")} ⤢</span>
    </button>
  );
}

type PartyCard = { entity: Entity; portrait: string | null; hero: boolean };

/** The party's cards: the hero, then the companions present — the portrait, the hit points, and the companion's state
 * (the conditions on record and the attitude the hero has noticed). */
export function StoryPartyCards({ data, play, portraitOf, onFocusPerson }: { onFocusPerson?: (id: string) => void; data: CampaignSnapshot; play: PlaySnapshot | null; portraitOf: (entityId: string) => string | null }) {
  const c = useCopy();
  const hero = heroOf(data, play);
  const cards: PartyCard[] = [
    ...(hero ? [{ entity: hero, portrait: portraitOf(hero.id), hero: true }] : []),
    ...partyOf(data, play).filter((row) => row.present && row.entity.id !== hero?.id).map((row) => ({ entity: row.entity, portrait: portraitOf(row.entity.id), hero: false })),
  ];
  if (!cards.length) return null;
  return (
    <section className={s.party} aria-label={c("Отряд", "The party")} data-testid="story-party" data-cards={cards.length}>
      <h3 className={s.railHead}>{c("Отряд", "Party")}</h3>
      {cards.map(({ entity, portrait, hero: isHero }) => {
        const attitude = isHero ? null : companionAttitude(entity);
        return (
          <article key={entity.id} className={s.partyCard} data-party-card={entity.id} data-hp={entity.hp ?? ""}>
            <span className={s.partyDisc} data-hero={isHero ? "1" : "0"} aria-hidden="true"
              style={portrait ? { background: `center / cover no-repeat url(${JSON.stringify(portrait)})` } : undefined}>{!portrait && (entity.name.trim()[0] ?? "?").toLocaleUpperCase()}</span>
            <div className={s.partyBody}>
              {onFocusPerson ? <button type="button" className={s.focusWord} onClick={() => onFocusPerson(entity.id)}>{entity.name}</button> : <b>{entity.name}</b>}
              {entity.hp !== null && <Gauge label={c("Хиты", "Hit points")} value={entity.hp} max={entity.max_hp} />}
              {entity.conditions.length > 0 && <span className={s.partyConditions}>{entity.conditions.join(" · ")}</span>}
              {attitude?.text && <span className={s.partyState} data-testid="companion-state">{attitude.text}</span>}
            </div>
          </article>
        );
      })}
    </section>
  );
}

/** The toolbar under the input: the DM model chip (to the settings), the register chip (plain ↔ literary, saved as the
 * DM option), «Continue» (sends «Continue.» as the turn), «Compose a picture» (PICTURE_COMPOSER_1); MERGE_ROUND_1 item 7:
 * the save control (the shell's header, gone in Story, carried it). */
export function StoryTools({ campaignId, dmSettings, settingsHref, savesHref, canSend, onContinue, composer }: {
  campaignId: string;
  dmSettings: DmSettings | null;
  settingsHref: string;
  savesHref: string;
  canSend: boolean;
  onContinue: () => void;
  /** PICTURE_COMPOSER_1: «Compose a picture» (its chip; the picture opens over the story as the scene does). */
  composer?: ReactNode;
}) {
  const c = useCopy();
  const [register, setRegister] = useState<DmNarration | null>(null);
  const [saving, setSaving] = useState(false);
  const narration: DmNarration = register ?? dmSettings?.options.narration ?? "plain";
  const toggle = async () => {
    if (!dmSettings || saving) return;
    const next: DmNarration = narration === "plain" ? "literary" : "plain";
    setRegister(next);
    setSaving(true);
    try {
      // the settings' revision moves with every save: read it fresh for each press (the boost switch's way)
      const fresh = await loadDmSettings(campaignId);
      const saved = await saveDmSettings(campaignId, { expectedRevision: fresh.revision, runtime: fresh.runtime, dmTurn: fresh.dmTurn, options: { narration: next } });
      setRegister(saved.options.narration);
    } catch {
      setRegister(await loadDmSettings(campaignId).then((fresh) => fresh.options.narration, () => narration));
    } finally { setSaving(false); }
  };
  const words: Record<DmNarration, string> = { plain: c("просто", "plain"), literary: c("литературно", "literary") };
  return (
    <span className={s.storyTools} data-testid="story-tools">
      <Link className={s.toolChip} href={settingsHref} data-testid="story-model" title={c("Модель ведущего — настройки кампании", "The DM's model — the campaign's settings")}>
        {dmSettings ? dmModelLabel(dmSettings, true) : "…"}
      </Link>
      <button type="button" className={s.toolChip} data-testid="story-register" data-register={narration} aria-pressed={narration === "literary"} disabled={!dmSettings || saving}
        title={c("Слог рассказа: просто (коротко) или литературно (полнее); сохраняется в настройках ведущего", "The narration's register: plain (short) or literary (fuller); saved in the DM's settings")}
        onClick={() => void toggle()}>
        {c("Слог", "Register")}: {words[narration]}
      </button>
      <Link className={s.toolChip} href={savesHref} data-testid="story-save" aria-label={c("Сохранить игру", "Save game")} title={c("Сейвы", "Saves")}>
        <Save size={15} strokeWidth={1.7} aria-hidden="true" />
      </Link>
      <button type="button" className={s.toolChip} data-testid="story-continue" disabled={!canSend} onClick={onContinue}
        title={c("Отправить «Продолжай.» как ход", "Send «Continue.» as the turn")}>
        {c("Продолжай", "Continue")} ↵
      </button>
      {composer}
    </span>
  );
}
