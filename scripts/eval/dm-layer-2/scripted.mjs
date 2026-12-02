// DM_LAYER_2 Part 6: the dry run's answers to the content layer's own requests — the prep (places, hooks, fronts, a
// villain, a five-turn first arc so that an arc end falls inside a short dry run), the seed fill, the digest and the arc
// prep — in the Messages API's streamed shape; every other request goes to GAME_PLAYER_1's scripted stand-in. No live call.
const lastUser = (body) => {
  for (let i = (body.messages ?? []).length - 1; i >= 0; i--) {
    const m = body.messages[i];
    if (m.role !== "user") continue;
    const text = (typeof m.content === "string" ? m.content : (m.content ?? []).filter((b) => b.type === "text").map((b) => b.text ?? "").join("\n")).trim();
    if (text) return text;
  }
  return "";
};
export const DRY_PREP = {
  truth: "Scripted truth: the low water is bought and sold in a dead man's name.", factions: [{ name: "The Poles", hiddenAim: "Scripted aim." }], secrets: ["Scripted secret one.", "Scripted secret two.", "Scripted secret three.", "Scripted secret four.", "Scripted secret five."],
  region: "The Lower Sluices", hooks: ["his sister Anwen in the Quiet House", "the tide-oath to Harl Oddo"], forHook: "the tide-oath to Harl Oddo",
  places: ["The ferry stage", "The reeve's hall", "The eel market", "Oddo's boathouse", "The bell-pole", "The grey sisters' almshouse", "The old weir", "Peat-cutters' row", "The drowned lane", "The salt store", "Widow Kell's farm", "The causeway inn"]
    .map((name, index) => ({ name, job: `scripted job ${index + 1}`, hook: index === 3 ? "the tide-oath to Harl Oddo" : index === 5 ? "his sister Anwen in the Quiet House" : null })),
  fronts: [{ key: "low_water", threat: "The river keeps falling", impendingDoom: "The lower farms go dry", segments: 4, grimPortents: ["Boats lie on the mud", "The eel weirs stand empty", "A sluice is found chained"], people: ["Reeve Scripted"] },
    { key: "called_oath", threat: "The Compact calls in old oaths", impendingDoom: "Corin's service is called for a killing", segments: 6, grimPortents: ["A ferryman asks after Corin", "A split tally is left at his door", "Harl Oddo comes himself"], people: ["Harl Oddo"] },
    { key: "quiet_house", threat: "The Quiet House sells its bonds upriver", impendingDoom: "Anwen is moved beyond letters", segments: 6, grimPortents: ["Grey sisters count heads at the almshouse", "A barge with barred windows ties up", "The almshouse stands empty"], people: [] }],
  villain: { name: "Scripted Villain", archetype: "sophisticate", selfView: "I keep the accounts honest.", network: [{ name: "Scripted Clerk", role: "writes the papers" }, { name: "Scripted Bailiff", role: "collects" }],
    reveal: { truth: "The villain signs in a dead man's name.", clues: ["Scripted clue one.", "Scripted clue two.", "Scripted clue three."] } },
  clocks: [], clues: ["Scripted clue A.", "Scripted clue B.", "Scripted clue C."], voices: [], length: { hours: 0.5, turns: 5 }, errand: "deliver the letter",
  acts: [{ untilTurn: 2, aim: "the errand offered", converge: "" }, { untilTurn: 5, aim: "the letter delivered", converge: "" }],
};
export const DRY_ARC = { arcTruth: "Scripted arc truth: the letter Corin delivered was the order to chain the sluice.", bornFrom: "Scripted consequence: the hero delivered the letter unopened.",
  forHook: "his sister Anwen in the Quiet House", errand: "find where the barge takes the bonded", length: { hours: 0.5, turns: 6 }, acts: [{ untilTurn: 2, aim: "the errand offered", converge: "" }, { untilTurn: 6, aim: "the barge found", converge: "" }],
  region: "The Lower Sluices", places: [{ name: "The barge quay", job: "where the arc turns", hook: "his sister Anwen in the Quiet House" }], villainClue: 2, falseLead: "Scripted false lead.", banTest: "Scripted ban test." };

function sse(text, model, n) {
  const events = [{ type: "message_start", message: { id: `msg_dry_${n}`, type: "message", role: "assistant", model, content: [], stop_reason: null, usage: { input_tokens: 2000, cache_read_input_tokens: 0, cache_creation_input_tokens: 0, output_tokens: 1 } } },
    { type: "content_block_start", index: 0, content_block: { type: "text", text: "" } }, { type: "content_block_delta", index: 0, delta: { type: "text_delta", text } }, { type: "content_block_stop", index: 0 },
    { type: "message_delta", delta: { stop_reason: "end_turn" }, usage: { output_tokens: 50 } }, { type: "message_stop" }];
  return new Response(events.map((e) => `event: ${e.type}\ndata: ${JSON.stringify(e)}\n\n`).join(""), { status: 200, headers: { "content-type": "text/event-stream", "request-id": `req_dry_${n}` } });
}

/** What the dry run answers to a content-layer request, or null (the request is someone else's). */
export function dryAnswer(body) {
  const ask = lastUser(body);
  if (/^Your prep between arcs/.test(ask)) return JSON.stringify(DRY_ARC);
  if (/^The table drew the kind of every place by dice/.test(ask)) {
    const places = [...ask.matchAll(/^- (.+?) — (small|thread|big)/gm)].map((found) => ({ place: found[1], what: `scripted ${found[2]} of ${found[1]}`, tiedTo: found[2] === "thread" ? "low_water" : null }));
    return JSON.stringify({ seeds: places });
  }
  if (/Your own prep before the next session|Write the whole layer again/.test(ask)) return JSON.stringify(DRY_PREP);
  if (/^Between sessions\. The session below has just ended/.test(ask)) return JSON.stringify({ recap: "Scripted recap: Corin is in Marrowmouth with the letter.", title: "Scripted chapter", lines: ["Scripted line."], threads: ["Scripted thread."],
    notebook: "Scripted notebook: I planned the ferry stage.", plans: [], playerLikes: null, hiddenLayer: null, folds: [], stinger: "Scripted meanwhile: boats lie on the mud.", channel: "a rumour" });
  return null;
}

/** The dry run's fetch: the content layer's requests answered here, the rest by `inner` (GAME_PLAYER_1's scripted fetcher). */
export function dryFetcher(inner) {
  let n = 0;
  return async (url, init = {}) => {
    let body = null;
    try { body = JSON.parse(String(init.body ?? "{}")); } catch { body = null; }
    const answer = body?.stream ? dryAnswer(body) : null;
    return answer === null ? inner(url, init) : sse(answer, body.model, ++n);
  };
}
