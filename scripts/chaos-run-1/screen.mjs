// CHAOS_RUN_1: the screen after a DM turn as text — PLAYTEST_MODEL_1's (scripts/playtest-model-1/screen.mjs: the story,
// the dice cards and their lines, the changes, the out-of-game lines, the map's things in sight, the chips, the check
// card, the party, the place and the clock, the journal, the buttons) with what a fight and a session end add on the
// play surface: the battle (the round, the order, each fighter's public hit points, armour, conditions and death saves,
// whose go it is), a reaction pause's buttons (as the battle screen sends them: «Reaction: …»), the level bar and the
// «Level up» card (LEVELING_1; the button sends `levelUpLine`), and the session-end card's recap. Pure: no request, no key.
import { askDifficultyWords, openAskOf } from "../../src/lib/gameplay/asked-check.ts";
import { levelingOf } from "../../src/lib/leveling/view.ts";

export { diff, parseReply, records } from "../playtest-model-1/screen.mjs";

const DIFF_WORD = { easy: "easy", normal: "normal", hard: "hard", very_hard: "very hard", nearly_impossible: "nearly impossible" };
const clock = (minutes) => { if (typeof minutes !== "number") return ""; const day = Math.floor(minutes / 1440) + 1, m = minutes % 1440; return `day ${day}, ${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const signed = (n) => (n < 0 ? `− ${Math.abs(n)}` : `+ ${n}`);

/** The active fight as the battle screen shows it (public rows only), or null. */
export function fightOf(play) {
  const encounter = (play.encounters ?? []).find((e) => e.status === "active") ?? null;
  if (!encounter) return null;
  const field = encounter.public_field ?? {};
  const rows = (play.participants ?? []).filter((p) => p.encounter_id === encounter.id).sort((a, b) => (a.turn_order ?? 0) - (b.turn_order ?? 0));
  return { encounter, field, rows };
}

/** The reaction pause's options when it waits on the party (the battle screen's buttons), else null. */
export function reactionOf(play, partyIds) {
  const fight = fightOf(play);
  const pending = fight?.field?.pendingReaction ?? null;
  if (!pending || !Array.isArray(pending.options) || !pending.options.length) return null;
  const row = fight.rows.find((p) => p.id === pending.targetId || p.entity_id === pending.targetId);
  if (row && row.entity_id && !partyIds.includes(row.entity_id)) return null;
  return { who: row?.public_name ?? null, options: pending.options, prompt: pending.prompt ?? pending.text ?? null };
}

/** The level bar and the card (the newest committed turn's projection). */
export function levelOf(play) { return levelingOf(play.turns ?? []); }

/** The screen after a DM turn, as text: what the play surface shows of it. */
export function screenOf({ turn, openingText, snap, play, dungeon, companionName, notice = null }) {
  const lines = [];
  if (notice) lines.push(notice, "");
  lines.push("[Story]", (turn ? (turn.narration ?? turn.told ?? "") : openingText ?? "").trim() || "(no text)");
  const checks = (turn?.checks ?? []).filter((c) => !c.withdrawn);
  if (checks.length) {
    lines.push("", "[Dice cards]");
    for (const c of checks) {
      const words = c.difficulty ? DIFF_WORD[c.difficulty] ?? c.difficulty : null;
      const target = c.dc !== null && c.dc !== undefined ? ` against ${c.kind === "attack" ? "AC" : "DC"} ${c.dc}${words ? ` (${words})` : ""}` : words ? ` against ${words}` : "";
      const verdict = c.natural === "crit" ? "CRITICAL SUCCESS" : c.natural === "fumble" ? "CRITICAL FAILURE" : c.kind === "attack" ? (c.success ? "HIT" : "MISS") : c.success ? "SUCCESS" : "FAILURE";
      lines.push(`- ${c.actorName} · ${c.reason ?? c.kind}: d20 ${(c.dice ?? []).join("/")} ${signed(c.modifier ?? 0)} = ${c.total}${target} — ${verdict}`);
      const outcome = turn.cardLines?.outcome?.[c.id];
      if (outcome) lines.push(`  Outcome: ${outcome}`);
      if (turn.cardLines?.untold?.includes(c.id)) lines.push("  (The game master has not said what this roll did.)");
    }
  }
  if (turn?.changes?.length) { lines.push("", "[Changes]"); for (const c of turn.changes.slice(0, 20)) lines.push(`- ${c.summary}`); }
  if (turn?.outOfGame?.length) { lines.push("", "[Out of game]"); for (const l of turn.outOfGame) lines.push(`- ${l}`); }
  const fight = fightOf(play);
  const partyIds = snap.entities.filter((e) => e.kind === "player" || e.kind === "companion").map((e) => e.id);
  if (fight) {
    const active = fight.rows.find((p) => p.id === fight.field.activeParticipantId);
    lines.push("", `[Fight] ${fight.encounter.public_summary ?? "a fight"} · round ${fight.encounter.round ?? "?"}${active ? ` · ${active.public_name}'s go` : ""}`);
    for (const p of fight.rows) {
      const r = p.public_resources ?? {};
      const hp = r.hp && typeof r.hp === "object" ? `HP ${r.hp.current}/${r.hp.max}` : "HP ?";
      const saves = r.deathSaves ? ` · death saves ${r.deathSaves.successes ?? 0}✓ ${r.deathSaves.failures ?? 0}✗` : "";
      lines.push(`- ${p.public_name} (${r.side ?? "?"}) · initiative ${r.initiative ?? "?"} · ${hp}${r.ac ? ` · AC ${r.ac}` : ""}${r.conditions?.length ? ` · ${r.conditions.map((c) => c.name ?? c).join(", ")}` : ""}${saves}${r.intent ? ` · intent: ${typeof r.intent === "string" ? r.intent : r.intent.text ?? ""}` : ""}`);
    }
    const log = (fight.field.log ?? []).slice(-6).map((row) => (typeof row === "string" ? row : row.text ?? row.line ?? "")).filter(Boolean);
    if (log.length) lines.push("Battle log:", ...log.map((l) => `  ${l}`));
  }
  const reaction = reactionOf(play, partyIds);
  if (reaction) lines.push("", `[Reaction] ${reaction.who ?? "You"}: ${reaction.prompt ?? "answer now"}`, reaction.options.map((o) => `[Reaction: ${o}]`).join("  "));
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
  const hero = party.find((e) => e.kind === "player");
  const coin = Object.entries(hero?.resources ?? {}).filter(([key, value]) => key.startsWith("currency_") && !/_(?:max|min)$/u.test(key) && Number(value) > 0)
    .map(([key, value]) => `${value} ${key.slice("currency_".length).replaceAll("_", " ")}`);
  if (hero) lines.push(`Purse: ${coin.length ? coin.join(" · ") : "empty"}`);
  const level = levelOf(play);
  if (level) {
    const l = level.leveling;
    lines.push(`Level ${l.level}${l.earned > l.level ? ` (level ${l.earned} earned)` : ""} · XP ${l.xp}${l.next !== null ? ` / ${l.next}` : ""}${l.recent?.length ? ` · last: ${l.recent.map((r) => `+${r.xp} ${r.why}`).join("; ")}` : ""}`);
    if (l.card && !level.taking) {
      lines.push("", `[Level up card] level ${l.card.level} · hit die d${l.card.hitDie} ${signed(l.card.con)}${l.card.features.length ? ` · ${l.card.features.join("; ")}` : ""}`);
      for (const choice of l.card.choices) lines.push(`  ${choice.label}: ${choice.options.join(" / ")}`);
      lines.push("[Level up]   (it waits until you press it)");
    }
  }
  const place = snap.locations.find((l) => l.id === snap.publicState?.current_location_id);
  lines.push("", "[Place]", `${place?.name ?? "—"} · ${clock(play.worldMinutes)}`);
  if (dungeon?.here) lines.push("(The map shows a dungeon level: lit cells, remembered cells, and the unknown under fog.)");
  const threads = (snap.quests ?? []).filter((q) => q.status === "open");
  if (threads.length) lines.push("", "[Journal]", ...threads.map((q) => `- ${q.title}`));
  lines.push("", `[Buttons] [Council] — speak with ${companionName} aside`);
  return lines.join("\n");
}
