// WORLD_1 Part 2: what the model is asked when the world sheet is built, and how its reply is read.
// One text request to the campaign's own DM model, strict JSON back. The model writes a DRAFT on a small grid; the
// server doubles it, routes the rivers and roads and checks it for consistency only (assemble.ts) — never for taste.
// A draft that contradicts itself goes back once or twice with the list of what does not hold.

import type { WorldFixed, WorldIssue } from "./assemble.ts";
import { DRAFT_GRID, parseDraft, REALM_IDS, TERRAIN_CHARS, TERRAIN_LEGEND, WILD, type WorldDraft } from "./sheet.ts";

export type WorldBuildSource = {
  language: "en" | "ru";
  campaignTitle: string;
  /** The wizard's words about the world and the campaign's canon documents (public text only). */
  canon: { title: string; body: string }[];
  /** The opening and where the story stands (public). */
  summary: string;
  /** The places the campaign already has, by name. */
  places: { name: string; status: string; description: string }[];
  /** Where the party is: the place and the region it belongs to (names from the records). */
  party: { place: string; region: string };
  /** What the owner's World Library sources say, entity by entity (pack-facts.ts), or an empty string. */
  packText: string;
  fixed: WorldFixed;
  /** The storyteller's own hidden notes (never shown to the players): the sheet agrees with them and gives none away. */
  hidden: string;
};

const SHAPE = JSON.stringify({
  name: "…", summary: "…",
  terrain: ["48 characters", "… 27 rows"], realmMap: ["48 characters", "… 27 rows"],
  realms: [{ id: "A", name: "…", capital: "…", people: "…", faith: "…", living: "…", knownFor: "…", fears: "…", peril: "calm|uneasy|dangerous" }],
  places: [{ name: "…", kind: "capital|town|site", at: [0, 0], line: "…", known: true }],
  rivers: [{ name: "…", course: [[0, 0], [0, 0]] }],
  roads: [{ from: "…", to: "…", name: "…" }],
  powers: [{ name: "…", domain: "…", text: "…" }],
  legends: [{ title: "…", text: "…", realm: "A" }],
  party: { place: "…", region: "…", at: [0, 0], north: "…", east: "…", south: "…", west: "…" },
});

/** Part 1's conventions that concern the land itself (docs/runs/world-1/conventions.md), as the draft's geography. */
const GEOGRAPHY = [
  "The land the way a drawn map of a continent has it:",
  "- One continent (islands and a second shore are welcome) with open sea along most of the frame; land takes about a third to a half of the cells. The coast is irregular: bays, capes, a gulf.",
  "- Mountains stand in chains — long ridges a few cells wide, with hills at their feet — not scattered single peaks.",
  "- Rivers rise in mountains or hills (or leave a lake) and run down to the sea, a lake or a larger river. They join, they never split, and they never climb.",
  "- Forests are large masses with a name's worth of size; deserts lie in the lee of mountains or far inland; marshes lie at river mouths and low coasts.",
  "- Realms are bounded by what the land gives: a ridge, a river, a forest's edge, the coast. Some land stays unclaimed.",
  "- A capital stands on water — the coast, a river or a lake. Roads are few: capital to neighbouring capital, capital to its town.",
].join("\n");

const SYSTEM = [
  "You design the world of a fantasy story as one sheet: a small map in characters and the realms, places, gods and legends on it. The sheet is the story's ground truth — the map is drawn from it and the story keeps to it later — so every part must agree with every other part.",
  "Reply with one JSON object only, no prose and no code fence, in this shape:",
  SHAPE,
  `terrain: exactly ${DRAFT_GRID.rows} strings of exactly ${DRAFT_GRID.cols} characters each; row 0 is the north edge, column 0 the west edge; one cell is about two days' ride. Characters: ${TERRAIN_LEGEND}.`,
  `realmMap: the same ${DRAFT_GRID.rows} × ${DRAFT_GRID.cols} grid; each cell is a realm's letter (${REALM_IDS.join(", ")}) or «${WILD}» for unclaimed land and all water. Each realm is one connected area.`,
  "realms: 3 to 7. id is the realm's letter on realmMap. capital is the name of one of the places. people, faith, living (how they live and trade), knownFor (one thing), fears (one thing — kept for the storyteller, players do not see it): a sentence each. peril: how dangerous its roads are.",
  "places: every capital, a town or two per realm, and a few sites (a ruin, a pass, a shrine, a tower). at is [column, row] on the grid — on land, inside the realm it belongs to; a site may stand on unclaimed land. line: one sentence. known: true for what everyone in this world knows of (capitals, great towns), false for what is only rumoured.",
  "rivers: 2 to 6, each a course of 2 to 6 cells [column, row] from its source to its mouth; the source on or beside mountains or hills, the mouth a sea or lake cell (or a cell of a river listed before it). The server finds the bed between your cells, downhill only: mountain › hills › lowland › water.",
  "roads: by the places' names; name the road when it has one, else an empty string.",
  "powers: the gods and powers, 2 to 6 — name, domain in a few words, and one paragraph each.",
  "legends: exactly three — title and one paragraph; realm is the letter of the realm that tells it, or null.",
  "party: place and region are given to you below — keep them; at is the cell the party's region lies in, inside a realm; north, east, south, west: what lies a day's ride that way, a sentence each.",
  "summary: two or three sentences on the continent as a whole. name: the continent's or known world's name.",
  GEOGRAPHY,
  "Write every name and sentence in the campaign language. Ground everything in the campaign's own words below; never contradict them. Where the owner's sources name a realm, a capital, a place, a river, a god or a legend, use exactly that name and what the sources say about it, and invent only what they leave open.",
].join("\n");

const flat = (text: string, max: number) => text.replace(/\s+/g, " ").trim().slice(0, max);

function fixedLines(fixed: WorldFixed): string[] {
  const lines: string[] = [];
  for (const realm of fixed.realms) lines.push(`- realm «${realm.name}»${realm.capital ? `, capital «${realm.capital}»` : ""}`);
  for (const place of fixed.places) lines.push(`- place «${place.name}»${place.realm ? ` in «${place.realm}»` : ""}`);
  for (const river of fixed.rivers) lines.push(`- river «${river}»`);
  for (const power of fixed.powers) lines.push(`- god or power «${power}»`);
  for (const legend of fixed.legends) lines.push(`- legend «${legend}»`);
  return lines;
}

/** The request: the campaign's own words first, then what the owner's sources fix, then the party. */
export function worldBuildRequest(source: WorldBuildSource): { system: string; user: string } {
  const fixed = fixedLines(source.fixed);
  const user = [
    `Campaign: ${source.campaignTitle}. Campaign language: ${source.language === "ru" ? "Russian" : "English"}.`,
    source.summary ? `Where the story stands: ${flat(source.summary, 1200)}` : "",
    source.canon.length ? `The campaign's own words about its world:\n${source.canon.map((doc) => `«${doc.title}»\n${flat(doc.body, 4000)}`).join("\n\n")}` : "",
    source.places.length ? `Places the campaign already has (they keep their names; those the party has seen lie in or near the party's region):\n${source.places.slice(0, 40).map((row) => `- ${row.name} (${row.status})${row.description ? `: ${flat(row.description, 200)}` : ""}`).join("\n")}` : "",
    source.packText ? `What the owner's sources say (these are fixed):\n${source.packText.slice(0, 14_000)}` : "",
    fixed.length ? `Names from the owner's sources that must be on the sheet exactly as written:\n${fixed.join("\n")}` : "",
    source.fixed.disputes.length ? `The sources disagree in ${source.fixed.disputes.length} place(s); use these values and leave the question to the owner:\n${source.fixed.disputes.map((row) => `- ${row.subject}, ${row.field}: «${row.used}» (also said: ${row.others.map((other) => `«${other}»`).join(", ")})`).join("\n")}` : "",
    source.hidden ? `Your own hidden notes as the storyteller (the players never see them). Keep the sheet consistent with them, and give none of it away: no secret in the summary, a realm's people, faith, living or knownFor, a place's line, a legend or what lies around the party; a place the players must not know exists stays off the sheet. A realm's fears is the one field the players do not see.\n${source.hidden.slice(0, 6000)}` : "",
    `The party is at «${source.party.place}», in the region «${source.party.region}». party.place and party.region are these two names.${source.fixed.partyAt ? ` The owner's map places this region at cell [${source.fixed.partyAt.c}, ${source.fixed.partyAt.r}] — party.at is that cell, and the land there is inside a realm.` : ""}`,
  ].filter(Boolean).join("\n\n");
  return { system: SYSTEM, user };
}

/** The second and third asks: the same draft back with what does not hold. Only the listed things change. */
export function worldRepairRequest(source: WorldBuildSource, draft: WorldDraft | null, issues: readonly WorldIssue[]): { system: string; user: string } {
  const first = worldBuildRequest(source);
  const user = [
    first.user,
    draft ? `Your sheet so far:\n${JSON.stringify(draft)}` : "Your last reply could not be read as the JSON object asked for.",
    `It does not hold together yet. Correct exactly these points and change nothing else — reply with the whole JSON object again:\n${issues.slice(0, 16).map((row) => `- ${row.message}`).join("\n")}`,
  ].join("\n\n");
  return { system: SYSTEM, user };
}

/** Rows a character or two off are a slip of counting: a short row is filled with what it ends in, a long one is cut.
 * More than `reach` off is the draft's own fault and goes back to the model. */
export function squareRows(rows: readonly string[], fill: string, allowed: (char: string) => boolean, reach = 3): { rows: string[]; mended: number } {
  let mended = 0;
  const out = rows.map((row) => {
    const chars = [...row].filter((char) => char !== " ");
    if (chars.length === DRAFT_GRID.cols) return chars.join("");
    if (Math.abs(chars.length - DRAFT_GRID.cols) > reach) return chars.join("");
    mended++;
    const last = chars.length && allowed(chars[chars.length - 1]) ? chars[chars.length - 1] : fill;
    return chars.length > DRAFT_GRID.cols ? chars.slice(0, DRAFT_GRID.cols).join("") : chars.join("") + last.repeat(DRAFT_GRID.cols - chars.length);
  });
  // a missing or extra row at the foot, the same way
  while (out.length < DRAFT_GRID.rows && DRAFT_GRID.rows - out.length <= 1 && out.length) { out.push(out[out.length - 1]); mended++; }
  if (out.length > DRAFT_GRID.rows && out.length - DRAFT_GRID.rows <= 1) { out.length = DRAFT_GRID.rows; mended++; }
  return { rows: out, mended };
}

/** The model's reply read as a draft: the JSON object inside the text, its two maps squared. Null when there is none. */
export function readDraftReply(reply: string): { draft: WorldDraft; mended: number } | null {
  const start = reply.indexOf("{"), end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let value: unknown;
  try { value = JSON.parse(reply.slice(start, end + 1)); } catch { return null; }
  const draft = parseDraft(value);
  if (!draft) return null;
  const terrain = squareRows(draft.terrain, "~", (char) => char in TERRAIN_CHARS);
  const realmMap = squareRows(draft.realmMap, WILD, (char) => char === WILD || (REALM_IDS as readonly string[]).includes(char));
  return { draft: { ...draft, terrain: terrain.rows, realmMap: realmMap.rows }, mended: terrain.mended + realmMap.mended };
}
