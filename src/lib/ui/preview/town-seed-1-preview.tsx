"use client";

// TOWN_SEED_1 Part 2: the Town tab's map (GlRegion, as the play surface mounts it) on the four synthetic settlements —
// each drawn from its plan, the hero's disc on the stop the party stands at, the hover naming each place with its
// square and what the hero knows of it («heard of», «named», visited). `painting`: a painting over the plan (Part 3);
// `walk`: the party on its way from its stop to another (`to`, a share of the way); `records`: the records come from
// `/preview/town-seed-1/records.json` instead of the fixture (the Part 4 proof's, served by the headless check).
import { useEffect, useMemo, useState } from "react";
import GlRegion from "@/components/live2d/engine/gl-region";
import { engineRegionState, withRegionPainting, type EngineRegionState } from "@/lib/live2d/engine/region-state";
import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import { currentSettlement } from "@/lib/gameplay/dm-loop/town-detail";
import { townSeedSnapshot } from "./town-seed-1-snapshot";
import { TOWN_SEED_TOWNS } from "./town-seed-1-towns";

type Records = { snapshot: CampaignSnapshot; hero: string };

export function TownSeedPreview({ town, painting, walk, records }: { town: string; painting: string | null; walk: { to: string; share: number } | null; records: boolean }) {
  const [loaded, setLoaded] = useState<Records | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [drawn, setDrawn] = useState<string | null>(null);
  const [intent, setIntent] = useState<string | null>(null);
  useEffect(() => {
    if (!records) return;
    let live = true;
    fetch("/preview/town-seed-1/records.json").then((r) => (r.ok ? r.json() : Promise.reject(new Error(`HTTP ${r.status}`))))
      .then((value: Records) => live && setLoaded(value), (error) => live && setFailed(String(error)));
    return () => { live = false; };
  }, [records]);
  const source = useMemo(() => {
    if (records) {
      if (!loaded) return null;
      const settlement = currentSettlement(loaded.snapshot);
      return settlement ? { snapshot: loaded.snapshot, settlementId: settlement.id, currentId: loaded.snapshot.publicState.current_location_id ?? "", hero: loaded.hero } : null;
    }
    const fixture = townSeedSnapshot(town);
    return { snapshot: fixture.snapshot, settlementId: fixture.settlementId, currentId: fixture.currentId, hero: "Wren" };
  }, [records, loaded, town]);
  const state = useMemo<EngineRegionState | null>(() => {
    if (!source) return null;
    const to = walk ? source.snapshot.locations.find((row) => row.name === walk.to || row.id === walk.to)?.id ?? null : null;
    const made = engineRegionState({ snapshot: source.snapshot, placements: [], prep: null, scale: "town", anchorId: source.settlementId, language: "en",
      travel: to ? { fromId: source.settlementId, toId: to, progress: walk!.share } : null });
    return made && painting ? withRegionPainting(made, { url: painting, width: 1280, height: 768 }) : made;
  }, [source, walk, painting]);
  if (failed) return <p data-testid="town-seed-failed">{failed}</p>;
  if (!state || !source) return <p>Loading…</p>;
  const plan = state.plan;
  const lots = plan ? plan.lots.map((lot) => {
    const mark = state.marks.find((row) => row.locationId === lot.placeId);
    return [lot.name, lot.cell.x, lot.cell.y, mark?.seeded ?? mark?.knowledge ?? "", lot.kind];
  }) : [];
  return (
    <main style={{ position: "fixed", inset: 0, display: "flex", flexDirection: "column", background: "#12100e", color: "#eadfc8", font: "13px/1.4 system-ui, sans-serif" }}
      data-testid="town-seed-preview" data-town={town} data-theme={plan?.theme ?? ""} data-drawn={drawn ?? ""} data-key={state.key} data-intent={intent ?? ""}
      data-lots={JSON.stringify(lots)} data-party={state.party.at ?? ""}>
      <nav style={{ display: "flex", gap: 14, padding: "6px 12px", alignItems: "baseline" }}>
        <b>{state.title}</b>
        <span>{plan ? `${plan.theme.replace("_", " ")} · ${plan.size} · ${plan.lots.length} places on their lots` : "no plan"}</span>
        <span style={{ flex: 1 }} />
        {!records && TOWN_SEED_TOWNS.map((row) => <a key={row.key} href={`?town=${row.key}`} style={{ color: row.key === town ? "#e3b74f" : "#b9ab90" }}>{row.name}</a>)}
      </nav>
      <div style={{ position: "relative", flex: 1 }}>
        <GlRegion state={state} fill hero={{ name: source.hero, initials: source.hero.slice(0, 1).toUpperCase(), portrait: null }}
          onReady={() => {}} onDrawn={setDrawn} onIntent={(message) => setIntent(message.text)} onOpen={() => {}} />
      </div>
    </main>
  );
}
