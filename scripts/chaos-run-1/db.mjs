// CHAOS_RUN_1: the sandbox database read back, read-only and free — what the records hold that the player's screen does
// not: a turn's receipts (the DM's tool calls and what the server answered), the DM-private state the stage reads for
// (the arc, the villain, the fronts, the «this turn» card's queue, leveling's record, the fights' private notes, the
// resistance metrics), the encounters, the loot ledger and the sessions. Every query runs in `psql` inside the sandbox's
// own database container (docker exec), in a child process whose environment has every APP_* and *_KEY name removed.
// Synthetic campaign only (this run's), never the owner's.
import { execFileSync } from "node:child_process";

const CONTAINER = "supabase_db_personal-rpg-console-sandbox";
const cleanEnv = () => Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^APP_|_KEY$|^ANTHROPIC_|^OPENROUTER_|^OPENAI_|^FAL_|^BEDROCK_|^AWS_/u.test(name)));
const uuid = (value) => { if (!/^[0-9a-f-]{36}$/iu.test(String(value))) throw new Error(`not a uuid: ${value}`); return value; };

/** One read-only query returning one JSON value (null when no row). */
export function sql(query) {
  const out = execFileSync("docker", ["exec", "-i", CONTAINER, "psql", "-U", "postgres", "-d", "postgres", "-At", "-v", "ON_ERROR_STOP=1", "-c",
    `begin transaction read only; ${query}; commit;`], { env: cleanEnv(), encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
  const lines = out.split("\n").filter((line) => line && line !== "BEGIN" && line !== "COMMIT");
  return lines.length ? JSON.parse(lines.join("\n")) : null;
}

/** A turn's receipts (call, ok, the DM's summary or the refusal, the player's line) and diagnostics. */
export function turnRow(operationId) {
  return sql(`select json_build_object('status', status, 'receipts', checkpoint->'dmLoop'->'receipts', 'diagnostics', checkpoint->'dmLoop'->'diagnostics', 'meta', checkpoint->'dmLoop'->'meta')
    from rpg_private.turns where id = '${uuid(operationId)}'`);
}
export function receiptsOf(row) {
  return (row?.receipts ?? []).map((receipt) => ({ name: receipt.call?.name, action: receipt.call?.arguments?.action ?? null, ok: !!receipt.result?.ok,
    dm: receipt.result?.ok ? receipt.result.summary ?? null : receipt.result?.reason ?? null, player: receipt.result?.ok ? receipt.result.player ?? null : null,
    args: ["combat", "upsert_character", "note_character", "quest", "loot", "level", "note_world", "kill", "damage"].includes(receipt.call?.name) ? receipt.call.arguments : undefined }));
}

/** The DM-private state the readings need (the arc, the villain, the truth, the fronts, the card's queue, leveling, the fights). */
export function dmPrivate(cid) {
  const contents = sql(`select contents from rpg_private.dm_state where campaign_id = '${uuid(cid)}'`) ?? {};
  const fact = contents.fact ?? {}, npc = contents.npc ?? {};
  const parse = (value) => { if (typeof value !== "string") return value ?? null; try { return JSON.parse(value); } catch { return value; } };
  const pick = (object, test) => Object.fromEntries(Object.entries(object).filter(([key]) => test(key)).map(([key, value]) => [key, parse(value)]));
  return {
    arc: parse(fact.cl_arc), villain: parse(fact.cl_villain), truth: parse(fact.cl_truth),
    fronts: pick(fact, (key) => key.startsWith("cl_front_")),
    plans: pick(fact, (key) => key.startsWith("cl_plan") || key.startsWith("plan_")),
    turnCard: parse(fact.turn_card), leveling: parse(fact.lv_state),
    metrics: parse(fact.cl_metrics ?? fact.metrics ?? contents.metrics ?? null),
    fights: pick(npc, (key) => key.startsWith("fight_")),
    factKeys: Object.keys(fact).sort(), npcKeys: Object.keys(npc).sort(),
  };
}

export function encounters(cid) {
  return sql(`select coalesce(json_agg(json_build_object('id', id, 'status', status, 'outcome', outcome, 'round', round, 'summary', public_summary) order by id), '[]') from public.rpg_encounters where campaign_id = '${uuid(cid)}'`);
}
export function lootLedger(cid) {
  return sql(`select ledger from rpg_private.loot_ledgers where campaign_id = '${uuid(cid)}'`);
}
export function sessions(cid) {
  return sql(`select coalesce(json_agg(row_to_json(s) order by s.updated_at), '[]') from (select id, status, title, recap, stinger, ending, updated_at from public.rpg_sessions where campaign_id = '${uuid(cid)}') s`);
}
/** The codex: every person's public record (kind, hp, conditions) and whether the DM marked them dead. */
export function people(cid) {
  return sql(`select coalesce(json_agg(json_build_object('name', name, 'kind', kind, 'hp', hp, 'max', max_hp, 'conditions', conditions) order by name), '[]') from public.rpg_entities where campaign_id = '${uuid(cid)}' and kind <> 'faction'`);
}
