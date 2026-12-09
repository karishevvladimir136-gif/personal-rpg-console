// PLAYTEST_MODEL_1 Part 1: the screen after a DM turn as text (what the play surface shows of it), the player's reply
// read back, and the public records before and after a turn with their difference. Pure: no request, no key.
import { askDifficultyWords, openAskOf } from "../../src/lib/gameplay/asked-check.ts";
import { COMPANION_NAME } from "./campaign.mjs";

const DIFF_WORD = { easy: "easy", normal: "normal", hard: "hard", very_hard: "very hard", nearly_impossible: "nearly impossible" };
const clock = (minutes) => { if (typeof minutes !== "number") return ""; const day = Math.floor(minutes / 1440) + 1, m = minutes % 1440; return `day ${day}, ${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const signed = (n) => (n < 0 ? `− ${Math.abs(n)}` : `+ ${n}`);

/** The screen after a DM turn, as text: what the play surface shows of it. */
export function screenOf({ turn, openingText, snap, play, dungeon }) {
  const lines = [];
  lines.push("[Story]", (turn ? (turn.narration ?? turn.told ?? "") : openingText ?? "").trim() || "(no text)");
  const checks = (turn?.checks ?? []).filter((c) => !c.withdrawn);
  if (checks.length) {
    lines.push("", "[Dice cards]");
    for (const c of checks) {
      const words = c.difficulty ? DIFF_WORD[c.difficulty] ?? c.difficulty : null;
      const target = c.dc !== null && c.dc !== undefined ? ` against DC ${c.dc}${words ? ` (${words})` : ""}` : words ? ` against ${words}` : "";
      const verdict = c.natural === "crit" ? "CRITICAL SUCCESS" : c.natural === "fumble" ? "CRITICAL FAILURE" : c.kind === "attack" ? (c.success ? "HIT" : "MISS") : c.success ? "SUCCESS" : "FAILURE";
      lines.push(`- ${c.actorName} · ${c.reason ?? c.kind}: d20 ${c.dice.join("/")} ${signed(c.modifier)} = ${c.total}${target} — ${verdict}`);
      const outcome = turn.cardLines?.outcome?.[c.id];
      if (outcome) lines.push(`  Outcome: ${outcome}`);
      if (turn.cardLines?.untold?.includes(c.id)) lines.push("  (The game master has not said what this roll did.)");
    }
  }
  if (turn?.changes?.length) { lines.push("", "[Changes]"); for (const c of turn.changes.slice(0, 16)) lines.push(`- ${c.summary}`); }
  if (turn?.outOfGame?.length) { lines.push("", "[Out of game]"); for (const l of turn.outOfGame) lines.push(`- ${l}`); }
  if (turn?.inSight?.length) {
    lines.push("", "[On the map: in sight]");
    for (const t of turn.inSight) lines.push(`- ${t.name} (${t.kind === "sound" ? "heard, not seen" : t.kind}${t.moving ? ", moving" : ""}) — ${bearingText(t.bearing)}`);
  }
  if (turn?.choice?.options?.length) {
    lines.push("", "[Choice]");
    if (turn.choice.ask) lines.push(turn.choice.ask);
    lines.push(turn.choice.options.map((o) => `[${o}]`).join("  "));
  }
  const open = openAskOf(play.turns ?? []);
  if (open?.state === "open") {
    const a = open.ask;
    const diff = askDifficultyWords(a.difficulty, false);
    lines.push("", "[Check card]", `${a.kind === "save" ? "Saving throw" : "Check"} · ${a.actorName} — ${a.reason}`,
      `d20 ${a.modifier ? signed(a.modifier) : ""}${a.addends.length ? ` (${a.addends.map((x) => `${signed(x.value)} ${x.source}`).join(", ")})` : ""}`,
      `Difficulty: ${[diff, a.dc !== null ? `DC ${a.dc}` : null].filter(Boolean).join(" · ") || "—"}${a.advantage !== "normal" ? ` · ${a.advantage}${a.advantageReason ? `: ${a.advantageReason}` : ""}` : ""}`,
      "[Roll]   (Or write something else — the check is withdrawn.)");
  }
  const party = snap.entities.filter((e) => e.kind === "player" || e.kind === "companion");
  lines.push("", "[Party]", ...party.map((e) => `- ${e.name}: HP ${e.hp}/${e.max_hp}, AC ${e.derived?.ac?.value ?? e.stats?.defense ?? "?"}${e.conditions?.length ? `, ${e.conditions.map((c) => c.name ?? c).join(", ")}` : ""}`));
  // PLAY_4_FIXES_2 item 4: the purse, as the party panel shows it (the records' money).
  const hero = party.find((e) => e.kind === "player");
  const coin = Object.entries(hero?.resources ?? {}).filter(([key, value]) => key.startsWith("currency_") && !/_(?:max|min)$/.test(key) && Number(value) > 0)
    .map(([key, value]) => `${value} ${key.slice("currency_".length).replaceAll("_", " ")}`);
  if (hero) lines.push(`Purse: ${coin.length ? coin.join(" · ") : "empty"}`);
  const place = snap.locations.find((l) => l.id === snap.publicState?.current_location_id);
  lines.push("", "[Place]", `${place?.name ?? "—"} · ${clock(play.worldMinutes)}`);
  if (dungeon?.here) lines.push("(The map shows a dungeon level: lit cells, remembered cells, and the unknown under fog.)");
  const threads = (snap.quests ?? []).filter((q) => q.status === "open");
  // PLAY_4_FIXES_2 item 3: every open entry (the ten-entry cap here was the «silent cap of ten» the player saw).
  if (threads.length) lines.push("", "[Journal]", ...threads.map((q) => `- ${q.title}`));
  lines.push("", `[Buttons] [Council] — speak with ${COMPANION_NAME} aside`);
  return lines.join("\n");
}

const bearingText = (b) => (!b || typeof b !== "object" ? String(b ?? "") : Array.isArray(b.cell) ? `grid cell ${b.cell.join(",")}` : `${b.feet} ft ${String(b.direction ?? "").toUpperCase()}`);

export function parseReply(text) {
  const notes = (text.match(/<notes>([\s\S]*?)<\/notes>/) ?? [])[1]?.trim() ?? "";
  const play = (text.match(/<play>([\s\S]*?)<\/play>/) ?? [])[1]?.trim() ?? "";
  const field = (name) => (notes.match(new RegExp(`^\\s*${name}:\\s*(.*)$`, "im")) ?? [])[1]?.trim() ?? "";
  return { notes, play, noticed: field("Noticed"), mismatch: field("Did not match"), wanted: field("Wanted") };
}

// ---- the records (public reads only) ----

export function records(snap, play, dungeon) {
  const storages = new Map(snap.storages.map((s) => [s.id, s.name]));
  const place = snap.locations.find((l) => l.id === snap.publicState?.current_location_id);
  return {
    place: place?.name ?? null,
    minutes: play.worldMinutes ?? null,
    people: Object.fromEntries(snap.entities.map((e) => [e.name, `${e.kind} HP ${e.hp}/${e.max_hp}${e.conditions?.length ? ` [${e.conditions.map((c) => c.name ?? c).join(", ")}]` : ""}`])),
    items: Object.fromEntries(snap.items.filter((i) => i.quantity > 0).map((i) => [`${i.name} @${storages.get(i.storage_id) ?? i.storage_id?.slice(0, 8) ?? "?"}`, i.quantity])),
    storages: snap.storages.map((s) => `${s.kind}:${s.name}`).sort(),
    places: Object.fromEntries(snap.locations.map((l) => [l.name, l.status])),
    journal: Object.fromEntries((snap.quests ?? []).map((q) => [q.title, q.status])),
    fight: (play.encounters ?? []).filter((e) => e.status !== "ended" && e.status !== "complete").length,
    dungeon: (dungeon?.levels ?? []).map((l) => `${l.title} (depth ${l.depth})${dungeon.here && l.view === dungeon.here ? " — the party is here" : ""}`),
  };
}
export function diff(before, after) {
  const out = {};
  for (const key of Object.keys(after)) {
    const a = before[key], b = after[key];
    if (JSON.stringify(a) === JSON.stringify(b)) continue;
    if (a && b && typeof a === "object" && !Array.isArray(a)) {
      const d = {};
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) if (JSON.stringify(a[k]) !== JSON.stringify(b[k])) d[k] = [a[k] ?? null, b[k] ?? null];
      out[key] = d;
    } else out[key] = [a ?? null, b ?? null];
  }
  return out;
}

