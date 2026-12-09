"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import type { MapPlacement } from "@/lib/map/placement-contracts";
import type { Live2dBoard } from "@/lib/live2d/contracts";
import { live2dCrumbs, regionAnchorOf, type Live2dCrumb } from "@/lib/live2d/hierarchy";
import { readWorld } from "@/lib/world/client";
import type { PublicWorld } from "@/lib/world/sheet-public";
import { regionBaseOf } from "../../play-surface/surface-states";
import s from "./world-zoom.module.css";

const WorldZoom = dynamic(() => import("./world-zoom"), { ssr: false });

// WORLD_1 Part 3: the Map page's world level, once the campaign has a world sheet — the engine's world, and from it
// one zoom down to the party's region and its settlement (world-zoom.tsx). It replaces the atlas's world pin map at
// that level. Without a sheet the page is as it was.

/** The campaign's world as everyone knows it (null: no sheet yet, or a synthetic preview). Read again when the
 * records change, so a place the party has since reached shows as visited. */
export function useWorldSheet(campaignId: string, off: boolean, revision: number): PublicWorld | null {
  const [world, setWorld] = useState<PublicWorld | null>(null);
  useEffect(() => {
    if (off) return;
    let alive = true, timer = 0;
    const since = Date.now();
    // While the build runs (it starts a little after «Play»), the page asks again, so the world lands on an open map
    // by itself; a campaign with no build yet is asked a few more times in its first minutes, then left alone.
    const read = () => void readWorld(campaignId).then((view) => {
      if (!alive) return;
      setWorld(view.world);
      if (view.status === "building") timer = window.setTimeout(read, 5000);
      else if (view.status === "none" && Date.now() - since < 180_000) timer = window.setTimeout(read, 15_000);
    }, () => {});
    read();
    return () => { alive = false; window.clearTimeout(timer); };
  }, [campaignId, off, revision]);
  return world;
}

/** The map's levels with the world on top: a flat campaign has no world level of its own until it has a sheet. */
export function withWorldCrumb(crumbs: Live2dCrumb[], world: PublicWorld | null): Live2dCrumb[] {
  return world && !crumbs.some((row) => row.level === "world") ? [{ level: "world", anchorId: null, name: world.name }, ...crumbs] : crumbs;
}

export function WorldLevel({ world, tree, placements, board, currentId, language, onIntent }: {
  world: PublicWorld; tree: CampaignSnapshot; placements: readonly MapPlacement[]; board: Live2dBoard; currentId: string | null; language: "ru" | "en"; onIntent: (text: string) => void;
}) {
  // the region and the settlement the party is in, as the region renderer draws them (the play surface's own states)
  const region = useMemo(() => regionBaseOf({ tree, placements, board, scale: "region", anchorId: regionAnchorOf(tree, placements, currentId), language }), [tree, placements, board, currentId, language]);
  const town = useMemo(() => {
    const anchorId = live2dCrumbs(tree, placements, currentId).filter((row) => row.level === "town" || row.level === "district").at(-1)?.anchorId ?? null;
    return region && anchorId ? regionBaseOf({ tree, placements, board, scale: "town", anchorId, language }) : null;
  }, [tree, placements, board, currentId, language, region]);
  const ru = language === "ru";
  return (
    <>
      <div className={s.stage} data-testid="world-level"><WorldZoom world={world} region={region} town={town} language={language} onIntent={onIntent} /></div>
      <ul className={s.realms} aria-label={ru ? "Державы" : "Realms"}>
        {world.realms.map((realm) => <li key={realm.id}><b>{realm.name}</b> — {ru ? "столица" : "capital"} {realm.capital}{realm.knownFor ? ` · ${realm.knownFor}` : ""}</li>)}
      </ul>
      {world.legends.length > 0 && <p className={s.legends}>{ru ? "Легенды" : "Legends"}: {world.legends.map((row) => row.title).join(" · ")}</p>}
    </>
  );
}
