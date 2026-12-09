// WIZARD_POLISH_1 item 12 (PLAY_2_FIX_LIST D): the journal's first page at the opening. The approved opening is not a turn,
// and the journal is written only by turns: the owner's Journal was empty («No open quests», no leads) while the hero
// carried hooks on his sheet, the adventure had a premise, and the opening named two unresolved things. On the opening's
// approval the server asks one small Haiku call over the hero's sheet (the player's own words), the adventure's premise and
// the opening text, and writes: one open quest (the premise), the hero's hooks as leads, the opening's unresolved things as
// leads — each pinned for the DM, so the owner can unpin any of it (migration 202612090202, action «opening.journal»).
// Nothing the hero does not know: the three texts are what the player wrote, agreed and read; no DM-private layer goes in.
// Pure: no server imports — the call and the write come in as functions (src/lib/server/journal-seed.ts gives the app's).
import type { AdventureCatalog } from "./contracts.ts";
import type { CampaignSnapshot, Entity, Quest } from "../persistence/contracts.ts";
import { firstJsonObject } from "../model-runtime/json-answer.ts";
import { sameSubject } from "../gameplay/journal-subject.ts";

export type JournalSeedInput = {
  language: "en" | "ru";
  hero: { name: string; sheet: string };
  premise: { title: string; text: string } | null;
  opening: string;
};
export type JournalSeedEntry = { title: string; description: string; kind: "quest" | "thread"; from: "premise" | "sheet" | "opening" };
/** The leads the page holds at most (the quest comes first; the SQL takes eight entries). */
export const JOURNAL_SEED_LEADS = 6;
const SHEET_CHARS = 2400;
const OPENING_CHARS = 6000;
const PREMISE_CHARS = 1600;

const flat = (value: unknown, max: number) => (typeof value === "string" ? value.replace(/\s+/gu, " ").trim().slice(0, max) : "");

/** The hero's sheet as the player wrote it: the description, the role and background, the limits, what is carried. */
export function heroSheetText(hero: Entity, items: CampaignSnapshot["items"] = []): string {
  const sheet = (hero.character_sheet ?? null) as { role?: string | null; background?: string; limitations?: string[] } | null;
  const carried = items.filter((row) => row.owner_entity_id === hero.id && row.quantity > 0).map((row) => row.name).slice(0, 12);
  return [hero.details?.trim() ?? "", sheet?.role ? `Role: ${sheet.role}` : "", sheet?.background ? `Background: ${sheet.background}` : "",
    sheet?.limitations?.length ? `Limits: ${sheet.limitations.join("; ")}` : "", carried.length ? `Carries: ${carried.join(", ")}` : ""]
    .filter(Boolean).join("\n").slice(0, SHEET_CHARS);
}

/** The opening the player read: the first session's opening narration (the scene before any player line), else the summary. */
export function openingTextOf(snapshot: CampaignSnapshot): string {
  const session = snapshot.sessions.find((row) => row.id === snapshot.publicState.current_session_id) ?? snapshot.sessions[0] ?? null;
  const scenes = snapshot.scenes.filter((row) => !session || row.session_id === session.id).sort((a, b) => (a.sequence ?? 0) - (b.sequence ?? 0));
  const firstPlayer = scenes.findIndex((row) => row.role === "player");
  const opening = scenes.slice(0, firstPlayer < 0 ? scenes.length : firstPlayer).filter((row) => row.role === "narration").at(-1);
  return (opening?.body || snapshot.publicState.summary || "").trim().slice(0, OPENING_CHARS);
}

/** The three texts from the records: the hero (the player's character), the active adventure, the opening. Null when there
 * is no hero or no opening yet. */
export function journalSeedInputOf(snapshot: CampaignSnapshot, catalog: Pick<AdventureCatalog, "adventures" | "activeAdventureId"> | null): JournalSeedInput | null {
  const hero = snapshot.entities.find((row) => row.kind === "player") ?? null;
  const opening = openingTextOf(snapshot);
  if (!hero || !opening) return null;
  const adventure = catalog ? catalog.adventures.find((row) => row.id === catalog.activeAdventureId)
    ?? catalog.adventures.find((row) => row.status === "active") ?? catalog.adventures.find((row) => row.status === "prepared") ?? null : null;
  return {
    language: snapshot.campaign.language === "ru" ? "ru" : "en",
    hero: { name: hero.name, sheet: heroSheetText(hero, snapshot.items) },
    premise: adventure?.premise?.trim() ? { title: adventure.title, text: adventure.premise.trim().slice(0, PREMISE_CHARS) } : null,
    opening,
  };
}

/** The one Haiku request: JSON only, in the campaign's language. */
export function journalSeedRequest(input: JournalSeedInput): { system: string; user: string; maxTokens: number } {
  const language = input.language === "ru" ? "Russian" : "English";
  const system = [
    "You open the journal of a tabletop role-playing campaign — the hero's own notebook — at the moment the first scene is approved. From three texts — the hero's sheet (the player's own words about the hero), the adventure's premise (what the table agreed to play) and the opening scene (what the hero has just seen and heard) — write the journal's first page:",
    "1. quest: ONE open quest — the adventure's premise as the hero's task, as the hero knows it: a short title (2–6 words) and one or two plain sentences: what the hero is to do, and for whom and what is at stake only as far as the premise says. Null when there is no premise.",
    `2. leads: at most ${JOURNAL_SEED_LEADS} open leads the hero can pull, each a short title (2–6 words) and one plain sentence:`,
    "   - from the sheet: each hook the sheet itself names — a letter, a debt, a name, a promise, someone the hero is looking for or who is looking for the hero — one lead each; only hooks the sheet states;",
    "   - from the opening: each thing the opening shows that is unresolved or does not add up — a count that comes up short, a knot nobody here would tie, a stranger watching, a door that should be locked — one lead each. Plain scene-setting (weather, lamps, a bell, a meal) is not a lead, and the premise's own task is the quest, never a lead as well.",
    "Rules: only what the hero knows from these texts. A lead says what was seen or owed and why it is open — never what it means, who did it, or any answer, culprit, secret or motive the texts do not state. Add no detail of your own: not whether a letter was read, not who is watching, not what someone feels, expects or fears. Write to the hero as «you» (the second person), never by name or as he or she. Nothing the three texts do not contain; no rules or game terms; no item lists; nothing about the hero's spells or gear unless the sheet makes it a hook. Every lead differs from the quest and from the other leads. Write the titles and sentences in " + language + ".",
    "Answer with one JSON object only: {\"quest\": {\"title\": \"…\", \"text\": \"…\"} or null, \"leads\": [{\"title\": \"…\", \"text\": \"…\", \"from\": \"sheet\" or \"opening\"}]}",
  ].join("\n");
  const user = [`HERO: ${input.hero.name}`, `THE HERO'S SHEET (the player's words):\n${input.hero.sheet || "(nothing written)"}`,
    input.premise ? `THE ADVENTURE'S PREMISE («${input.premise.title}»):\n${input.premise.text}` : "THE ADVENTURE'S PREMISE: (none)",
    `THE OPENING SCENE:\n${input.opening}`].join("\n\n");
  return { system, user, maxTokens: 900 };
}

const titleOf = (value: unknown) => flat(value, 90).replace(/^[«"“'(\[]+|[»"”')\].:;,!]+$/gu, "").trim();
const keyOf = (value: string) => value.toLocaleLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();

/** The model's answer as journal entries: the quest first, then the leads (sheet, then opening), each with a title and one
 * sentence, no duplicates (of each other or of an open journal entry already on record), at most JOURNAL_SEED_LEADS leads. */
export function parseJournalSeed(value: Record<string, unknown> | null, existing: readonly Pick<Quest, "title" | "status">[] = []): JournalSeedEntry[] {
  if (!value) return [];
  const taken = new Set(existing.filter((row) => row.status === "open").map((row) => keyOf(row.title)));
  // PLAY_4_FIXES_2 item 3: one entry per subject — «Pay the Patient Ann's Mooring» and «The Unpaid Mooring Fee» were both
  // seeded before turn 1; the second is the first's subject (journal-subject.ts, the DM's quest tool merges the same way).
  const titles = existing.filter((row) => row.status === "open").map((row) => row.title);
  const out: JournalSeedEntry[] = [];
  const add = (raw: unknown, kind: JournalSeedEntry["kind"], from: JournalSeedEntry["from"]) => {
    if (!raw || typeof raw !== "object") return;
    const row = raw as Record<string, unknown>;
    const title = titleOf(row.title);
    const description = flat(row.text ?? row.description, 400);
    if (!title || title.length < 2 || !description) return;
    const key = keyOf(title);
    if (!key || taken.has(key) || titles.some((other) => sameSubject(other, title))) return;
    taken.add(key);
    titles.push(title);
    out.push({ title, description, kind, from });
  };
  add(value.quest, "quest", "premise");
  const leads = Array.isArray(value.leads) ? value.leads : [];
  const from = (row: unknown): JournalSeedEntry["from"] => ((row as { from?: unknown } | null)?.from === "sheet" ? "sheet" : "opening");
  for (const row of [...leads.filter((lead) => from(lead) === "sheet"), ...leads.filter((lead) => from(lead) !== "sheet")]) {
    if (out.filter((entry) => entry.kind === "thread").length >= JOURNAL_SEED_LEADS) break;
    add(row, "thread", from(row));
  }
  return out;
}

/** The campaign already has its seed (a repeated approval, a retried request): nothing to ask. */
export const journalSeeded = (snapshot: Pick<CampaignSnapshot, "quests">) => snapshot.quests.some((row) => row.detail?.seed === "opening");

// ---- the seed: read, ask once, write once ----

type Usage = { inputTokens: number; outputTokens: number };
/** The small model's answer (src/lib/server/haiku-call.ts HaikuAnswer). */
export type JournalSeedAnswer = { text: string; usage: Usage | null; costUsdMicros: number; error: string | null };
/** What the seed did, for the log and the proof (never the texts themselves). */
export type JournalSeedOutcome = { status: "written" | "skipped" | "nothing" | "failed"; reason: string | null; entries: JournalSeedEntry[];
  questIds: string[]; costUsdMicros: number; usage: Usage | null };
export type JournalSeedWrite = (payload: { requestId: string; timeline: CampaignSnapshot["timeline"];
  entries: { title: string; description: string; kind: "quest" | "thread" }[] }) => Promise<unknown>;
export type JournalSeedDeps = {
  ask: (request: { system: string; user: string; maxTokens?: number }) => Promise<JournalSeedAnswer>;
  /** rpg_bootstrap «opening.journal» for this campaign. */
  write: JournalSeedWrite;
  requestId: () => string;
};

/** The journal's first page: once per campaign; never throws (the opening stands without it). */
export async function seedOpeningJournal(snapshot: CampaignSnapshot, catalog: Pick<AdventureCatalog, "adventures" | "activeAdventureId"> | null,
  deps: JournalSeedDeps): Promise<JournalSeedOutcome> {
  const none = (status: JournalSeedOutcome["status"], reason: string, extra: Partial<JournalSeedOutcome> = {}): JournalSeedOutcome =>
    ({ status, reason, entries: [], questIds: [], costUsdMicros: 0, usage: null, ...extra });
  if (journalSeeded(snapshot)) return none("skipped", "already seeded");
  const input = journalSeedInputOf(snapshot, catalog);
  if (!input) return none("nothing", "no hero or no opening text");
  let answer: JournalSeedAnswer;
  try { answer = await deps.ask(journalSeedRequest(input)); }
  catch (error) { return none("failed", String((error as Error)?.message ?? error).slice(0, 120)); }
  const spent = { costUsdMicros: answer.costUsdMicros, usage: answer.usage };
  if (answer.error) return none("failed", answer.error, spent);
  const entries = parseJournalSeed(firstJsonObject(answer.text), snapshot.quests);
  if (!entries.length) return none("nothing", "the answer named no quest and no lead", spent);
  try {
    const result = await deps.write({ requestId: deps.requestId(), timeline: snapshot.timeline,
      entries: entries.map(({ title, description, kind }) => ({ title, description, kind })) }) as { skipped?: boolean; questIds?: unknown } | null;
    if (result?.skipped) return none("skipped", "already seeded", { ...spent, entries });
    return { status: "written", reason: null, entries, questIds: Array.isArray(result?.questIds) ? result.questIds.map(String) : [], ...spent };
  } catch (error) {
    return none("failed", String((error as Error)?.message ?? error).slice(0, 120), { ...spent, entries });
  }
}
