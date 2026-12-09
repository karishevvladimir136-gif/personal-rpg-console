"use client";

import { useCallback, useEffect, useState } from "react";
import { buildWorld, readWorld } from "@/lib/world/client";
import type { WorldView } from "@/lib/world/sheet-public";
import { Panel, registry as r, useCopy } from "../../registry/primitives";

/** WORLD_1 Part 2 item 5: «Build the world» for a campaign already in play — on the owner's press only, never by
 * itself. A new campaign gets its world at «Play»; this panel also shows where that build stands, the sheet's size,
 * and the questions the owner's sources left open (a disagreement is shown, never settled silently). */
export function BuildWorldPanel({ campaignId, preview }: { campaignId: string; preview?: boolean }) {
  const c = useCopy();
  const [view, setView] = useState<WorldView | null>(null);
  const [state, setState] = useState<"idle" | "asking" | "failed">("idle");
  const load = useCallback(() => readWorld(campaignId).then(setView).catch(() => setState("failed")), [campaignId]);
  useEffect(() => { if (!preview) void load(); }, [load, preview]);
  // while a build runs the panel looks again every few seconds; it stops when the build lands
  const building = view?.status === "building";
  useEffect(() => {
    if (!building || preview) return;
    const timer = setInterval(() => void load(), 5000);
    return () => clearInterval(timer);
  }, [building, load, preview]);
  const press = async () => {
    setState("asking");
    try { await buildWorld(campaignId); await load(); setState("idle"); } catch { setState("failed"); }
  };
  const world = view?.world ?? null;
  const seconds = view?.job.ms ? Math.round(view.job.ms / 1000) : null;
  return (
    <Panel eyebrow={c("Мир", "World")} title={c("Карта мира", "The world map")} label={c("Карта мира", "The world map")}>
      <p className={r.muted}>
        {world
          ? c(`«${world.name}»: держав — ${world.realms.length}, мест — ${world.places.length}, рек — ${world.rivers.length}.`, `«${world.name}»: ${world.realms.length} realms, ${world.places.length} places, ${world.rivers.length} rivers.`)
          : c("У этой кампании ещё нет листа мира: континент, державы, столицы, боги и легенды.", "This campaign has no world sheet yet: the continent, its realms, capitals, gods and legends.")}
        {" "}
        {building ? c("Мир строится в фоне — игра не ждёт; обычно это одна–пять минут.", "The world is being built in the background — the game does not wait; usually one to five minutes.")
          : view?.status === "failed" ? c("Последняя попытка не удалась — можно попробовать ещё раз.", "The last attempt did not hold together — it can be tried again.")
          : world && seconds !== null ? c(`Построен за ${seconds} с.`, `Built in ${seconds} s.`) : ""}
      </p>
      {view?.status === "failed" && view.job.issues.length > 0 && (
        <ul className={r.muted}>{view.job.issues.slice(0, 6).map((line) => <li key={line}>{line}</li>)}</ul>
      )}
      {world && world.disputes.length > 0 && (
        <div data-world-disputes>
          <p>{c("Ваши источники расходятся — решите в Библиотеке мира, затем постройте мир заново:", "Your sources disagree — settle it in the World Library, then build the world again:")}</p>
          <ul>{world.disputes.map((row) => <li key={`${row.subject}:${row.field}`}>{row.subject} — {row.field}: «{row.used}» {c("(на карте) или", "(on the map) or")} {row.others.map((other) => `«${other}»`).join(", ")}</li>)}</ul>
        </div>
      )}
      <button type="button" className={world ? r.btnGhost : r.btnMain} data-build-world disabled={preview || building || state === "asking"} onClick={() => void press()}>
        {building ? c("Строится…", "Building…") : world ? c("Построить мир заново", "Build the world again") : c("Построить мир", "Build the world")}
      </button>
      {state === "failed" && <p className={r.muted} role="status">{c("Не получилось — попробуйте ещё раз.", "That did not work — try again.")}</p>}
    </Panel>
  );
}
