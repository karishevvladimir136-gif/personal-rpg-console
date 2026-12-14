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
