// Browser-local pointers to public views. Never serialise prose, server state or asset URLs.
export type MemoryFrame = {
  id: string; picture: string | null; place: string; title: string;
  party: { x: number; y: number; initials: string }[];
};

export const memoryScope = (campaign: string, timeline: string, epoch: number) =>
  JSON.stringify(["rpg-scene-history-v1", campaign, timeline, epoch]);

/** The earliest observed view wins. Rendering an old turn after reloading cannot rewrite it. */
export function rememberFrame(previous: MemoryFrame[], frame: MemoryFrame, limit = 120): MemoryFrame[] {
  if (!frame.place || !frame.id || previous.some((row) => row.id === frame.id)) return previous;
  return [...previous, frame].slice(-limit);
}

export function visibleFrames(raw: string | null, visible: ReadonlySet<string>): MemoryFrame[] {
  try {
    const rows: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(rows)) return [];
    return rows.slice(-120).filter((v): v is MemoryFrame =>
      !!v && typeof v.id === "string" && visible.has(v.id) && (v.picture === null || typeof v.picture === "string") &&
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

// Only the reader writes in the margin. Never export it to the DM or to campaign pins.
export type Margin = { id: string; text: string; marked: boolean };
export const maxNote = 600;
export const noteScope = (campaign: string, timeline: string, epoch: number) =>
  JSON.stringify(["rpg-private-margin-v1", campaign, timeline, epoch]);

export function readNotes(raw: string | null, allowed: ReadonlySet<string>): Margin[] {
  try {
    const values: unknown = JSON.parse(raw || "[]");
    if (!Array.isArray(values)) return [];
    const found = new Map<string, Margin>();
    for (const v of values) {
      if (!v || !allowed.has(v.id) || typeof v.text !== "string" || v.text.length > maxNote ||
          typeof v.marked !== "boolean" || (!v.text && !v.marked)) continue;
      found.set(v.id, { id: v.id, text: v.text, marked: v.marked });
    }
    return [...found.values()];
  } catch { return []; }
}
function replaceNote(notes: Margin[], next: Margin) {
  const keep = notes.filter((n) => n.id !== next.id);
  return next.text || next.marked ? [...keep, next] : keep;
}
export function markTurn(notes: Margin[], id: string) {
  const prior = notes.find((n) => n.id === id);
  return replaceNote(notes, { id, text: prior?.text ?? "", marked: !prior?.marked });
}
export function editNote(notes: Margin[], id: string, text: string) {
  const prior = notes.find((n) => n.id === id);
  return replaceNote(notes, { id, text: text.slice(0, maxNote), marked: !!prior?.marked });
}

type StorySource = PublicMoment & { mode: string; status: string; narration: string | null; input: string };
export function journalTurns<T extends StorySource>(rows: readonly T[]) {
  return rows.filter((t) => t.mode === "game" && t.status === "committed" && t.narration?.trim()).reverse();
}

const fold = (s: string) => s.normalize("NFC").toLowerCase().replaceAll("ё", "е");
export function matchingMemories<T extends StorySource>(story: readonly T[], places: MemoryFrame[], notes: Margin[], query: string, onlyNotes: boolean) {
  const names = new Map(places.map((p) => [p.id, p.title]));
  const margins = new Map(notes.map((n) => [n.id, n]));
  const words = fold(query).split(/\s+/).filter(Boolean);
  return story.filter((turn) => {
    const local = margins.get(turn.id);
    if (onlyNotes && !local) return false;
    if (!words.length) return true;
    const fields = [turn.input, turn.narration, local?.text, names.get(turn.id), ...(turn.inSight?.map((s) => s.name) ?? [])];
    const text = fold(fields.join("\n"));
    return words.every((word) => text.includes(word));
  });
}
