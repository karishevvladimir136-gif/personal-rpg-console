"use client";

// DUNGEON_1 Part 4: the preview frame round the dungeon map — the turn of the scripted walk, the player's line, the
// payload's counts, and what a click would write into the action box. Synthetic records only.
import { useState } from "react";
import dynamic from "next/dynamic";
import type { WalkRecord } from "@/lib/live2d/dungeon/mine-walk";

const DungeonMap = dynamic(() => import("./dungeon-map"), { ssr: false });

type Props = { record: WalkRecord; turns: number; initialLevel: string | null; painted: number[]; levelIds: Record<string, number> };

export function DungeonPreview({ record, turns, initialLevel, painted, levelIds }: Props) {
  const [draft, setDraft] = useState("");
  const [drawn, setDrawn] = useState(false);
  const here = record.views.here;
  return (
    <main style={{ background: "#0d0b09", color: "#e8dcc4", minHeight: "100vh", padding: 16, fontFamily: "Georgia, serif", boxSizing: "border-box" }} data-drawn={drawn ? "yes" : "no"}>
      <header style={{ display: "flex", gap: 16, alignItems: "baseline", marginBottom: 8 }}>
        <strong data-testid="walk-turn">Turn {record.turn} / {turns}</strong>
        <span>«{record.player}»</span>
        <span style={{ marginLeft: "auto", opacity: 0.7 }}>{here ? `${here.title} — level ${here.depth}` : ""}{painted.length ? " · painted" : " · ink"}</span>
      </header>
      <div style={{ position: "relative", height: "calc(100vh - 270px)", border: "1px solid #3a3128", overflow: "hidden" }}>
        <DungeonMap levels={record.views} initialLevel={initialLevel} onDraft={setDraft} onDrawn={() => setDrawn(true)}
          paintingUrl={painted.length ? (view) => (painted.includes(levelIds[view.locationId]) ? `/preview/live2d/dungeon/painting?depth=${levelIds[view.locationId]}&turn=${record.turn}` : null) : undefined} />
      </div>
      <footer style={{ marginTop: 8, opacity: 0.8, fontSize: 14 }} data-testid="walk-draft">{draft ? `Action box: ${draft}` : record.fight ? `Fight on the level's grid: ${record.fight.grid.join(" × ")} (level ${record.fight.levelGrid.join(" × ")})` : " "}</footer>
    </main>
  );
}
