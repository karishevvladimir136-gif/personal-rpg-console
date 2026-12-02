// DM_LAYER_2 Parts 4 and 6: a campaign's journal from the app's own records, in the shape scripts/eval/lib/content-metrics.mjs
// reads — the sessions, each game turn with what the player wrote, what the DM told, the accepted and rejected record calls,
// the turn's meta and diagnostics — plus what the run noted beside it: where each turn stood and who was present, and what
// the fronts did between sessions. A synthetic campaign's journal may be committed; an owner's never is.
import { frontsOf } from "../../../src/lib/gameplay/dm-loop/fronts.ts";
import { arcStateOf, campaignTruthOf, dispositionsOf, villainOf } from "../../../src/lib/gameplay/dm-loop/arcs.ts";
import { seedTableOf, FLOATING_SECRETS_PER_SESSION } from "../../../src/lib/gameplay/dm-loop/seeds.ts";
import { contentLogOf } from "../../../src/lib/gameplay/dm-loop/content-layer.ts";
import { actPlanOf } from "../../../src/lib/gameplay/dm-loop/clock.ts";

export const privateStateOf = async (app, cid) => (await app.f.one("select contents from rpg_private.dm_state where campaign_id=$1", [cid]))?.contents ?? {};

/** Where the hero stands and which people are present, right now (the run notes it after each turn). */
export async function standingOf(app, cid) {
  const location = await app.f.one("select l.name from public.rpg_public_state s left join public.rpg_locations l on l.id=s.current_location_id where s.campaign_id=$1", [cid]);
  const runtime = await app.f.one("select configuration from rpg_private.runtime_state where campaign_id=$1", [cid]);
  const ids = runtime?.configuration?.presentEntityIds ?? [];
  const people = ids.length ? await app.f.query("select name from public.rpg_entities where campaign_id=$1 and kind='npc' and id = any($2::uuid[]) order by name", [cid, ids]) : [];
  return { place: location?.name ?? null, present: people.map((row) => row.name) };
}

/** The content layer as it stands (DM-only): the seed table, the fronts, the villain, the arc, the truth, the dispositions. */
export async function contentState(app, cid) {
  const privateState = await privateStateOf(app, cid);
  const source = { privateState };
  const names = Object.fromEntries((await app.f.query("select id,name from public.rpg_entities where campaign_id=$1", [cid])).map((row) => [row.id, row.name]));
  return { truth: campaignTruthOf(source), arc: arcStateOf(source), actPlan: actPlanOf(source), seeds: seedTableOf(source), fronts: frontsOf(source), villain: villainOf(source), log: contentLogOf(source),
    dispositions: Object.entries(dispositionsOf(source)).map(([id, value]) => ({ person: names[id] ?? id, ...value })), hiddenLayer: String(privateState.fact?.hidden_layer ?? "") };
}

/** What the fronts did across a digest: the clocks' steps and the portents that landed, from the state before and after. */
export function frontMovesBetween(before, after) {
  return after.flatMap((front) => {
    const was = before.find((row) => row.key === front.key);
    if (!was) return [];
    return [{ key: front.key, threat: front.threat, step: front.filled - was.filled, filled: front.filled, segments: front.segments,
      landed: front.portents.slice(was.landed, front.landed), doom: front.done && !was.done ? front.doom : null }];
  });
}

/** The journal: the committed game turns of each session in order, with the run's notes (`standing` by operation id,
 * `frontMoves` by session id). */
export async function journalOf(app, cid, { standing = {}, frontMoves = {}, title = "" } = {}) {
  const sessions = await app.f.query("select id,title from public.rpg_sessions where campaign_id=$1", [cid]);
  const scenes = await app.f.query("select session_id, min(sequence) first from public.rpg_scenes where campaign_id=$1 group by session_id", [cid]);
  const order = new Map(scenes.map((row) => [row.session_id, Number(row.first)]));
  const turns = await app.f.query("select id,status,input,narration,checkpoint,session_id,created_at from rpg_private.turns where campaign_id=$1 and status='committed' order by created_at, id", [cid]);
  let n = 0;
  const bySession = new Map();
  for (const row of turns) {
    const input = row.input ?? {};
    if ((input.mode ?? "game") !== "game") continue;
    const loop = row.checkpoint?.dmLoop ?? {};
    const turn = { n: ++n, id: row.id, at: row.created_at, player: String(input.input ?? ""), narration: String(row.narration ?? ""), ...(standing[row.id] ?? { place: null, present: [] }),
      meta: loop.meta ?? null, diagnostics: (loop.diagnostics ?? []).filter((item) => ["content_layer", "suspected_leak", "implicit_finish", "records_retry_asked"].includes(item.kind)),
      receipts: (loop.receipts ?? []).map((receipt) => ({ call: { name: receipt.call?.name, arguments: receipt.call?.arguments ?? {} },
        result: receipt.result?.ok ? { ok: true, value: receipt.result.value ?? {}, summary: receipt.result.summary ?? "" } : { ok: false, reason: receipt.result?.reason ?? "" } })) };
    if (!bySession.has(row.session_id)) bySession.set(row.session_id, []);
    bySession.get(row.session_id).push(turn);
  }
  const list = sessions.filter((row) => bySession.has(row.id)).sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
    .map((row) => ({ id: row.id, title: row.title, turns: bySession.get(row.id), frontMoves: frontMoves[row.id] ?? [] }));
  const state = await contentState(app, cid);
  return { campaign: title, floatingCap: FLOATING_SECRETS_PER_SESSION, sessions: list, arc: state.arc ? { n: state.arc.n, hooks: state.arc.hooks, history: state.arc.history, forHook: state.arc.forHook } : null };
}
