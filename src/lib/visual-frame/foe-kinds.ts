// MAPS_2 Part 2 item 5: foes by kind. A kind is the stat block's name (constable, dock hand, cutthroat, wolf): the DM
// gives it on record with the fight's stat block rows (the combatant's public `kind`); without one, the fighter's public
// name without its count («Dock hand 2» → «dock hand»). Each kind gets one token picture per campaign, drawn once at the
// cheap model from the kind's record line (the public description of the first foe of that kind) in the campaign's
// style, and cached by kind: the picture's caption is the kind. A named foe takes the kind's token until a portrait of
// their own is drawn. Pure: the server queues (pictures-service.ts), the screens look up.
import type { PictureBoard, PublicPicture } from "./pictures.ts";

export const KIND_MAX_CHARS = 40;
/** At most this many kinds are queued in one ask (a fight's foes rarely have more). */
export const KIND_BATCH_MAX = 6;

const clean = (text: string) => text.normalize("NFC").replace(/\s+/g, " ").trim();

/** The kind's own spelling: lower case, single spaces, at most 40 characters; null when nothing is left. */
export function normalKind(text: string | null | undefined): string | null {
  if (typeof text !== "string") return null;
  const kind = clean(text).toLocaleLowerCase().slice(0, KIND_MAX_CHARS).trim();
  return kind || null;
}

/** A foe's kind: the stat block's name on record, else the public name without its count — «Wolf 2», «Wolf #2» and
 * «Wolf B» are all «wolf»; a named foe with no kind on record is its own kind. */
export function foeKindOf(input: { kind?: string | null; name: string }): string | null {
  const given = normalKind(input.kind);
  if (given) return given;
  const name = clean(input.name).replace(/\s*(?:№|#)?\s*\d{1,3}$/u, "").replace(/\s+[A-ZА-ЯЁ]$/u, "");
  return normalKind(name);
}

/** The first sentence of a public description, for the kind's record line (at most 240 characters). */
export function recordLine(details: string | null | undefined): string {
  const text = clean(details ?? "");
  const first = text.split(/(?<=[.!?…])\s+/u)[0] ?? "";
  return first.slice(0, 240);
}

export const isKindToken = (row: Pick<PublicPicture, "composition" | "kind">) => row.composition === "token" && row.kind === "anchor";

/** The ready token of each kind on the board (the newest one when a kind was drawn again). */
export function kindTokens(board: Pick<PictureBoard, "pictures">): Map<string, PublicPicture> {
  const out = new Map<string, PublicPicture>();
  for (const row of board.pictures) {
    if (!isKindToken(row) || row.status !== "ready" || row.hidden) continue;
    const kind = normalKind(row.caption);
    if (!kind) continue;
    const before = out.get(kind);
    if (!before || before.createdAt < row.createdAt) out.set(kind, row);
  }
  return out;
}

export type KindFoe = { entityId: string; name: string; kind: string | null; details: string };
export type KindTokenPlan = { kind: string; entityId: string; line: string }[];
/** The kinds of the foes given that have no token yet: none ready, none in work, and none tried in the active style
 * (one attempt per kind per style version, as for any anchor; a failure is never retried on its own). In the order the
 * foes come, each kind once, at most `max`. */
export function kindTokenPlan(input: { foes: readonly KindFoe[]; board: Pick<PictureBoard, "pictures">; styleId: string | null; max?: number }): KindTokenPlan {
  const tried = new Set<string>();
  for (const row of input.board.pictures) {
    if (!isKindToken(row)) continue;
    const kind = normalKind(row.caption);
    if (!kind) continue;
    if (row.status === "ready" || row.status === "queued" || row.status === "generating" || row.styleVersionId === input.styleId) tried.add(kind);
  }
  const plan: KindTokenPlan = [];
  const seen = new Set<string>();
  for (const foe of input.foes) {
    const kind = foeKindOf(foe);
    if (!kind || seen.has(kind)) continue;
    seen.add(kind);
    if (tried.has(kind)) continue;
    // the kind's record line: the first foe of the kind with a description says what the kind looks like
    const described = input.foes.find((row) => foeKindOf(row) === kind && recordLine(row.details));
    plan.push({ kind, entityId: (described ?? foe).entityId, line: described ? recordLine(described.details) : "" });
    if (plan.length >= (input.max ?? KIND_BATCH_MAX)) break;
  }
  return plan;
}

/** What a foe's disc carries: their own portrait when one is drawn, else their kind's token, else nothing (the
 * procedural figure, the initial). */
export function foeTokenOf(input: { portrait: PublicPicture | null; kind: string | null; tokens: ReadonlyMap<string, PublicPicture> }): { picture: PublicPicture; by: "portrait" | "kind" } | null {
  if (input.portrait) return { picture: input.portrait, by: "portrait" };
  const token = input.kind ? input.tokens.get(input.kind) ?? null : null;
  return token ? { picture: token, by: "kind" } : null;
}
