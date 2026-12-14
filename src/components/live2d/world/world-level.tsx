"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { MapPlacement } from "@/lib/map/placement-contracts";
import type { Live2dBoard } from "@/lib/live2d/contracts";
import { live2dCrumbs, regionAnchorOf, type Live2dCrumb } from "@/lib/live2d/hierarchy";
import { buildWorld, readWorld } from "@/lib/world/client";
import type { PublicWorld, WorldView } from "@/lib/world/sheet-public";
import { registry as r, useCopy } from "../../registry/primitives";
import { regionBaseOf, sceneStateOf } from "../../play-surface/surface-states";
import { usePictures } from "../../registry/live-frames";
import { PartyScene } from "./place-layer";
import s from "./world-zoom.module.css";

const WorldZoom = dynamic(() => import("./world-zoom"), { ssr: false });

// WORLD_1 Part 3: the Map page's world level, once the campaign has a world sheet — the engine's world, and from it
// one zoom down to the party's region and its settlement (world-zoom.tsx). It replaces the atlas's world pin map at
// that level. Without a sheet the page is as it was.

/** The campaign's world as everyone knows it (null: no sheet yet, or a synthetic preview). Read again when the
 * records change, so a place the party has since reached shows as visited. */
export function useWorldSheet(campaignId: string, off: boolean, revision: number): PublicWorld | null {
  return useWorldView(campaignId, off, revision).world;
}

/** FIX_FROM_FLAGS_1 Part 6: the world sheet with its state — none, building, ready, failed — and when it was built (the
 * Map page's world line); `again` reads it again (after «Build the world sheet»). */
export function useWorldView(campaignId: string, off: boolean, revision: number): { world: PublicWorld | null; view: WorldView | null; again: () => void } {
  const [view, setView] = useState<WorldView | null>(null);
  const [nonce, setNonce] = useState(0);
  const world = view?.world ?? null;
  useEffect(() => {
    if (off) return;
    let alive = true, timer = 0;
    const since = Date.now();
    // While the build runs (it starts a little after «Play»), the page asks again, so the world lands on an open map
    // by itself; a campaign with no build yet is asked a few more times in its first minutes, then left alone.
    const read = () => void readWorld(campaignId).then((next) => {
      if (!alive) return;
      setView(next);
      if (next.status === "building") timer = window.setTimeout(read, 5000);
      else if (next.status === "none" && Date.now() - since < 180_000) timer = window.setTimeout(read, 15_000);
    }, () => {});
    read();
    return () => { alive = false; window.clearTimeout(timer); };
  }, [campaignId, off, revision, nonce]);
  return { world, view, again: () => setNonce((value) => value + 1) };
}

/** FIX_FROM_FLAGS_1 Part 6 (the owner's «где наш модуль World»): the world on the Map page — «World: <name> · sheet built
 * <date>», the World Lab one click away as the sheet's workshop; with no sheet, «Build the world sheet · ≈ $0.34» (WORLD_1's
 * own build, at its reported cost; the owner's press only). A campaign with no premise has no line: its top tier is the
 * region alone, as before. */
export function WorldLine({ campaignId, view, hasPremise, labHref, onBuilt, preview = false }: {
  campaignId: string; view: WorldView | null; hasPremise: boolean; labHref: string; onBuilt: () => void; preview?: boolean;
}) {
  const c = useCopy();
  const [asking, setAsking] = useState<"idle" | "asking" | "failed">("idle");
  if (!view) return null;
  const world = view.world;
  const built = view.updatedAt ? new Date(view.updatedAt).toLocaleDateString(c.language === "ru" ? "ru-RU" : "en-GB", { day: "numeric", month: "short", year: "numeric" }) : null;
  if (world) return (
    <p className={s.worldLine} data-testid="world-line" data-status={view.status}>
      <b>{c("Мир", "World")}: {world.name}</b>{built ? c(` · лист построен ${built}`, ` · sheet built ${built}`) : ""}
      {" · "}<a href={labHref}>{c("Мастерская мира", "World Lab")}</a>
    </p>
  );
  if (view.status === "building") return <p className={s.worldLine} data-testid="world-line" data-status="building">{c("Мир строится в фоне — обычно одна–пять минут.", "The world is being built in the background — usually one to five minutes.")}</p>;
  if (!hasPremise) return null;
  const press = async () => {
    setAsking("asking");
    try { await buildWorld(campaignId); setAsking("idle"); onBuilt(); } catch { setAsking("failed"); }
  };
  return (
    <p className={s.worldLine} data-testid="world-line" data-status={view.status}>
      <span>{c("У этой кампании ещё нет листа мира: континент, державы, столицы, боги и легенды.", "This campaign has no world sheet yet: the continent, its realms, capitals, gods and legends.")}</span>
      <button type="button" className={r.btnMain} data-testid="build-world-sheet" disabled={preview || asking === "asking"} onClick={() => void press()}>
        {c(`Построить лист мира · ≈ $${WORLD_SHEET_USD.toFixed(2)}`, `Build the world sheet · ≈ $${WORLD_SHEET_USD.toFixed(2)}`)}
      </button>
      {view.status === "failed" && <span>{c("Прошлая попытка не удалась.", "The last attempt did not hold together.")}</span>}
      {asking === "failed" && <span role="status">{c("Не получилось — попробуйте ещё раз.", "That did not work — try again.")}</span>}
    </p>
  );
}
/** WORLD_1's report: a sheet built for ≈ $0.34. */
export const WORLD_SHEET_USD = 0.34;

/** The map's levels with the world on top: a flat campaign has no world level of its own until it has a sheet. */
export function withWorldCrumb(crumbs: Live2dCrumb[], world: PublicWorld | null): Live2dCrumb[] {
  return world && !crumbs.some((row) => row.level === "world") ? [{ level: "world", anchorId: null, name: world.name }, ...crumbs] : crumbs;
}

export function WorldLevel({ world, tree, placements, board, currentId, language, onIntent, start = "world" }: {
  world: PublicWorld; tree: CampaignSnapshot; placements: readonly MapPlacement[]; board: Live2dBoard; currentId: string | null; language: "ru" | "en"; onIntent: (text: string) => void;
  /** FIX_FROM_FLAGS_1 Part 6: the Map page's top tiers are one zoom — it opens at the tier the page is on. */
  start?: "world" | "region" | "town";
}) {
  // the region and the settlement the party is in, as the region renderer draws them (the play surface's own states)
  const region = useMemo(() => regionBaseOf({ tree, placements, board, scale: "region", anchorId: regionAnchorOf(tree, placements, currentId), language }), [tree, placements, board, currentId, language]);
  const town = useMemo(() => {
    const anchorId = live2dCrumbs(tree, placements, currentId).filter((row) => row.level === "town" || row.level === "district").at(-1)?.anchorId ?? null;
    return region && anchorId ? regionBaseOf({ tree, placements, board, scale: "town", anchorId, language }) : null;
  }, [tree, placements, board, currentId, language, region]);
  const pictures = usePictures();
  const place = useMemo(() => {
    if (!currentId || currentId !== tree.publicState.current_location_id || board.campaignId !== tree.campaign.id) return null;
    return sceneStateOf({
      snapshot: tree, board, locationId: currentId, language, presentIds: null,
      picture: (id) => {
        const row = pictures?.board.pictures.find((p) => p.id === id && p.status === "ready");
        if (!row || !pictures) return null;
        const url = pictures.urlFor(row);
        if (!url) return null;
        return { url, width: row.width ?? 1376, height: row.height ?? 768, pins: row.review?.pins ?? null };
      },
    })?.state ?? null;
  }, [tree, board, currentId, language, pictures]);
  const ru = language === "ru";
  return (
    <>
      <div className={s.stage} data-testid="world-level">
        <PartyScene.Provider value={place}>
          <WorldZoom world={world} region={region} town={town} language={language} onIntent={onIntent} start={start} />
        </PartyScene.Provider>
      </div>
      <ul className={s.realms} aria-label={ru ? "Державы" : "Realms"}>
        {world.realms.map((realm) => <li key={realm.id}><b>{realm.name}</b> — {ru ? "столица" : "capital"} {realm.capital}{realm.knownFor ? ` · ${realm.knownFor}` : ""}</li>)}
      </ul>
      {world.legends.length > 0 && <p className={s.legends}>{ru ? "Легенды" : "Legends"}: {world.legends.map((row) => row.title).join(" · ")}</p>}
    </>
  );
}
