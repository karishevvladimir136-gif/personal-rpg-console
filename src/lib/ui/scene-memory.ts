// Browser-local pointers to public views. Never serialise prose, server state or asset URLs.
export type MemoryFrame = {
  id: string; picture: string; place: string; title: string;
  party: { x: number; y: number; initials: string }[];
};

export const memoryScope = (campaign: string, timeline: string, epoch: number) =>
  JSON.stringify(["rpg-scene-history-v1", campaign, timeline, epoch]);

/** The earliest observed view wins. Rendering an old turn after reloading cannot rewrite it. */
export function rememberFrame(previous: MemoryFrame[], frame: MemoryFrame, limit = 120): MemoryFrame[] {
  if (!frame.picture || !frame.place || !frame.id || previous.some((row) => row.id === frame.id)) return previous;
  return [...previous, frame].slice(-limit);
}

export function visibleFrames(raw: string | null, visible: ReadonlySet<string>): MemoryFrame[] {
  try {
    const rows: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(rows)) return [];
    return rows.slice(-120).filter((v): v is MemoryFrame =>
      !!v && typeof v.id === "string" && visible.has(v.id) && typeof v.picture === "string" &&
      typeof v.place === "string" && typeof v.title === "string" && Array.isArray(v.party) &&
      v.party.every((p: MemoryFrame["party"][number]) => !!p && typeof p.initials === "string" &&
        Number.isFinite(p.x) && Number.isFinite(p.y) && p.x >= 0 && p.y >= 0 && p.x <= 1 && p.y <= 1));
  } catch { return []; }
}

type PublicMoment = { id: string; inSight?: readonly { name: string; kind: string }[] | null };
/** Only compare backwards, using the supplied public turn order. An absence is not proof of destruction. */
export function previousVisit<T extends PublicMoment>(newestFirst: readonly T[], frames: readonly MemoryFrame[], currentId: string) {
  const at = newestFirst.findIndex((t) => t.id === currentId);
  const places = new Map(frames.map((t) => [t.id, t.place]));
  const location = places.get(currentId);
  if (!location || at < 0) return null;
  let away = false;
  for (const turn of newestFirst.slice(at + 1)) {
    const place = places.get(turn.id);
    if (!place) continue;
    if (place !== location) away = true;
    else if (away) return turn;
  }
  return null;
}

export function newObservations(now: PublicMoment, before: PublicMoment): string[] {
  if (!now.inSight || !before.inSight) return [];
  const old = new Set(before.inSight.map((t) => JSON.stringify([t.name.toLowerCase(), t.kind])));
  return [...new Set(now.inSight.filter((t) => !old.has(JSON.stringify([t.name.toLowerCase(), t.kind]))).map((t) => t.name))];
}
