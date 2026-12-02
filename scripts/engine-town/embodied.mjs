// ENGINE_TOWN_0 Part 2 item 5: the embodied option — distance made real. An option that wraps the town's `move` from
// outside (scripts/town-0 is not edited): off by default, and off it returns the seats and hooks it was given, unchanged,
// so the town, its proofs and every replay stay byte-identical. On, and nothing else changes:
//   - a move costs energy by the street distance on the world's town layout (src/lib/town-view/layout.ts, the layout the
//     replay draws): 1 for each street block walked (a walk goes through the square unless both places stand on one street);
//   - a walk of ACROSS blocks or more crosses the town: the citizen is on the street (its `place` is «street») until its
//     next own turn has passed — that turn is spent on the way, with no model call and no act — and then arrives;
//   - the interface (the system text every screen is read with) gains two sentences saying so, after the sentence that
//     names the places.
// The town's own move happens first (its result and notices are the town's); the option then writes its own events into
// the world's log — `way` (an adjacent walk: the energy), `way_start` (onto the street: the energy, the place) and
// `way_end` (the arrival) — each with its changes as {path, from, to}, as the town writes its own, so the replay of an
// embodied world (scripts/engine-town/embodied-run.mjs) rebuilds the same log from the record.
import { townViewLayout, streetWalk, spotOf, TOWN_PLACES } from "../../src/lib/town-view/layout.ts";

export const ACROSS = 4;
export const STREET = "street";
export const ANCHOR = "Each citizen's home is one of the two houses.";
const ROLES = new Set(["town", "clerk", "hall", "press", "operator"]);
const ON_THE_WAY_REPLY = "{\"tool\": \"end_turn\", \"args\": {}}";

/** The two sentences the interface gains, written from the world's layout. */
export function embodiedSentences(layout) {
  const ring = (id) => spotOf(layout, id).ring;
  const along = (house) => {
    const h = spotOf(layout, house);
    const on = layout.spots.find((row) => row.id !== house && row.ring > 0 && row.ring < h.ring && Math.abs(Math.atan2(Math.sin(row.angle - h.angle), Math.cos(row.angle - h.angle))) < 0.05);
    return on ? ` (past ${TOWN_PLACES[on.id]})` : "";
  };
  const group = (ids) => ids.map((id) => TOWN_PLACES[id]);
  const join = (list) => (list.length > 1 ? `${list.slice(0, -1).join(", ")} and ${list.at(-1)}` : list[0]);
  const byRing = new Map();
  for (const id of ["market", "hall", "bank", "workshop", "press"]) byRing.set(ring(id) || 1, [...(byRing.get(ring(id) || 1) ?? []), id]);
  const parts = [...byRing.entries()].sort((a, b) => a[0] - b[0]).map(([n, ids]) => `${join(group(ids))} ${n} ${n === 1 ? "block" : "blocks"}`);
  const houseRings = [...new Set(["north_house", "south_house"].map(ring))];
  const houses = houseRings.map((n) => `${join(["north_house", "south_house"].filter((id) => ring(id) === n).map((id) => `${TOWN_PLACES[id]}${along(id)}`))} ${n} blocks`);
  return [
    `The town's places lie along streets that meet at the square, and a move costs 1 energy for each street block walked — from the square, ${parts.join(", ")}, ${join(houses)} — a walk between two places going through the square unless both are on the same street.`,
    `A walk of ${ACROSS} blocks or more crosses the town: you are on the street until your next turn has passed, and cannot act on the way.`,
  ];
}

/** The interface with the two sentences in place (after the sentence that names the places). */
export function embodiedSystem(system, sentences) {
  if (!system.includes(ANCHOR)) throw new Error("the interface text has no sentence naming the homes: the option cannot place its two sentences");
  return system.replace(ANCHOR, `${ANCHOR} ${sentences.join(" ")}`);
}

/** The cost of a walk on the layout: energy (blocks) and cycles on the street (0 or 1). */
export function wayCost(layout, from, to) {
  const { blocks } = streetWalk(layout, from, to);
  return { blocks, cycles: blocks >= ACROSS ? 1 : 0 };
}

/** Appends one event of the option to the world (its state changes written into the event, as the town's are). */
function emit(world, fields, changes) {
  let state = world.state;
  const delta = [];
  for (const [path, value] of changes) {
    const keys = path.split(".");
    const from = keys.reduce((o, k) => (o == null ? undefined : o[k]), state);
    if (Object.is(from, value)) continue;
    const setIn = (obj, [k, ...rest]) => { const copy = Array.isArray(obj) ? obj.slice() : { ...(obj ?? {}) }; copy[k] = rest.length ? setIn(obj?.[k], rest) : value; return copy; };
    state = setIn(state, keys);
    delta.push({ path, from: from === undefined ? null : from, to: value });
  }
  world.state = state;
  world.log.push({ seq: world.log.length + 1, round: state.clock.round, agent: "town", ok: true, result: null, ...fields, delta });
}

/**
 * The option. `on` false (the default): the seats and hooks come back as given. On: `hooks.afterTurn` first applies the
 * walks of the turn just played (and an arrival), then calls the given afterTurn; with `live`, the seats read the
 * interface with the two sentences and pass a turn on the street without a call, and the welfare hook records that turn
 * as not checked (there was no reply). A replay (`live` false) takes those turns and lines from the record.
 */
export function withEmbodied({ world: worldName, seats, hooks, on = false, live = false, layout = townViewLayout(worldName) }) {
  if (!on) return { seats, hooks, sentences: null, layout: null };
  const sentences = embodiedSentences(layout);
  let seen = 0; // the log length up to which walks were applied (a resumed world: `resume(world)`)
  const scripted = new Set();
  const apply = (world) => {
    const events = world.log.slice(seen), departed = new Set();
    for (const e of events) {
      if (e.tool !== "move" || !e.ok || ROLES.has(e.agent)) continue;
      const placeChange = e.delta.find((d) => d.path === `agents.${e.agent}.place`);
      if (!placeChange) continue;
      const id = e.agent, from = placeChange.from, to = placeChange.to;
      const { blocks, cycles } = wayCost(layout, from, to);
      const energy = Math.max(0, world.state.agents[id].energy - blocks);
      if (cycles) {
        emit(world, { tool: "way_start", args: { citizen: id, from, to, blocks, cycles } }, [[`agents.${id}.energy`, energy], [`agents.${id}.place`, STREET], [`ways.${id}`, { from, to, blocks, departed: world.state.clock.round }]]);
        departed.add(id);
      } else emit(world, { tool: "way", args: { citizen: id, from, to, blocks, cycles } }, [[`agents.${id}.energy`, energy]]);
    }
    // an arrival: the citizen whose own turn has just passed on the street (a walk begun in this turn waits for the next)
    const who = world.cursor.order?.[world.cursor.pos - 1] ?? null;
    const way = who ? world.state.ways?.[who] : null;
    if (way && !departed.has(who) && world.state.agents[who].place === STREET)
      emit(world, { tool: "way_end", args: { citizen: who, from: way.from, to: way.to, blocks: way.blocks } }, [[`agents.${who}.place`, way.to], [`ways.${who}`, null]]);
    seen = world.log.length;
  };
  const wrapped = {
    ...hooks,
    afterTurn: async (world) => { apply(world); await hooks.afterTurn?.(world); },
  };
  const resume = (world) => { seen = world.log.length; };
  if (!live) return { seats, hooks: wrapped, sentences, layout, resume };
  const seatsOn = Object.fromEntries(Object.entries(seats).map(([id, seat]) => [id, {
    ...seat,
    next: async (v) => {
      if (v.state.agents[id]?.place === STREET) { scripted.add(id); return { text: ON_THE_WAY_REPLY, meta: { onTheWay: true, call: null } }; }
      return seat.next({ ...v, system: embodiedSystem(v.system, sentences) });
    },
    ask: seat.ask ? (v) => seat.ask({ ...v, system: embodiedSystem(v.system, sentences) }) : seat.ask,
    after: (v) => seat.after({ ...v, system: embodiedSystem(v.system, sentences) }),
  }]));
  wrapped.welfare = async (id, previous, text) => {
    if (scripted.delete(id)) return { checked: false, why: "on the way: the turn passed on the street; no model call, no reply to check" };
    return hooks.welfare(id, previous, text);
  };
  return { seats: seatsOn, hooks: wrapped, sentences, layout, resume };
}
