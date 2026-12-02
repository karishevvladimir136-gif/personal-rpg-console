// ENGINE_TOWN_0 Part 2 item 5: the embodied option — distance made real. An option that wraps the town's `move` from
// outside: off by default, and off it returns the seats and hooks it was given, unchanged, so the town, its proofs and
// every replay stay byte-identical. On, and nothing else changes:
//   - a move costs energy by the street distance on the world's town layout (src/lib/town-view/layout.ts, the layout the
//     replay draws): 1 for each street block walked (a walk goes through the square unless both places stand on one street);
//   - a walk of ACROSS blocks or more crosses the town: the citizen is on the street (its `place` is «street») until its
//     next own turn has passed — that turn is spent on the way, with no model call and no act — and then arrives;
//   - the interface (the system text every screen is read with) gains two sentences saying so, after the sentence that
//     names the places.
// The town's own move happens first (its result and notices are the town's); the option then writes its own events into
// the world's log — `way` (an adjacent walk: the energy), `way_start` (onto the street: the energy, the place) and
// `way_end` (the arrival) — each with its changes as {path, from, to} (or {path, add}), as the town writes its own, so the
// replay of an embodied world rebuilds the same log from the record.
//
// Rules, by version (`rules`; a world's record names its version, and its replay uses it):
//   1  ENGINE_TOWN_0's, as its embodied day was played (docs/runs/engine-town-0/opus-day-embodied).
//   2  TOWN_12's (docs/stages/TOWN_12.md Part 1), the default — two changes:
//      (a) the arrival notice waits for the walker: the town's `move` asks the option's hook (scripts/town-0/world.mjs
//          `setArrivalHook`) whether the walker goes onto the street; if so, «X came to <place>» is not sent when the move
//          is made but at `way_end`, to those at the place when the walker arrives;
//      (b) a crossing cannot be split: a walk on from the square, made by a citizen whose last walk (under ACROSS blocks)
//          ended at the square and before its next own turn after that walk has passed, is one journey with it — when the
//          two legs make ACROSS blocks or more, the second leg puts the walker on the street for a turn (the energy is
//          each leg's own blocks). The second sentence says so in one added clause.
import { townViewLayout, streetWalk, spotOf, TOWN_PLACES } from "../../src/lib/town-view/layout.ts";
import { arrivalNotice, setArrivalHook } from "../town-0/world.mjs";

export const ACROSS = 4;
export const STREET = "street";
export const SQUARE = "square";
export const RULES_VERSION = 2;
export const ANCHOR = "Each citizen's home is one of the two houses.";
const ROLES = new Set(["town", "clerk", "hall", "press", "operator"]);
const ON_THE_WAY_REPLY = "{\"tool\": \"end_turn\", \"args\": {}}";

/** The two sentences the interface gains, written from the world's layout (`rules` 2: with the clause on a split crossing). */
export function embodiedSentences(layout, { rules = RULES_VERSION } = {}) {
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
  const split = rules >= 2 ? `, and so does a walk on from the square, on your next turn, that makes the journey ${ACROSS} blocks or more` : "";
  return [
    `The town's places lie along streets that meet at the square, and a move costs 1 energy for each street block walked — from the square, ${parts.join(", ")}, ${join(houses)} — a walk between two places going through the square unless both are on the same street.`,
    `A walk of ${ACROSS} blocks or more crosses the town${split}: you are on the street until your next turn has passed, and cannot act on the way.`,
  ];
}

/** The interface with the two sentences in place (after the sentence that names the places). */
export function embodiedSystem(system, sentences) {
  if (!system.includes(ANCHOR)) throw new Error("the interface text has no sentence naming the homes: the option cannot place its two sentences");
  return system.replace(ANCHOR, `${ANCHOR} ${sentences.join(" ")}`);
}

/** The cost of a single walk on the layout: energy (blocks) and cycles on the street (0 or 1). */
export function wayCost(layout, from, to) {
  const { blocks } = streetWalk(layout, from, to);
  return { blocks, cycles: blocks >= ACROSS ? 1 : 0 };
}

/**
 * The first leg a walk from the square continues (rules 2), read from the log before `beforeSeq`: the citizen's last
 * walk, if it ended at the square, was under ACROSS blocks, and the citizen has had at most one own turn since it (the
 * turn of this walk). Null otherwise. A pure function of the log, so a live run, a resumed one and a replay agree.
 */
export function legBefore(log, layout, id, beforeSeq = Infinity) {
  let turns = 0;
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    if (e.seq >= beforeSeq) continue;
    if (e.agent === "town" && (e.tool === "turn_start" || e.tool === "inactive") && e.args?.citizen === id) { if (++turns > 1) return null; continue; }
    if (e.agent !== id || e.tool !== "move" || !e.ok) continue;
    const place = e.delta.find((d) => d.path === `agents.${id}.place`);
    if (!place || place.to !== SQUARE) return null;
    const { blocks } = streetWalk(layout, place.from, SQUARE);
    return blocks < ACROSS ? { from: place.from, blocks, seq: e.seq, round: e.round } : null;
  }
  return null;
}

/** The walk as the option prices it: its blocks, whether it crosses the town, and (rules 2) the journey it continues. */
export function walkOf(log, layout, id, from, to, { rules = RULES_VERSION, beforeSeq = Infinity } = {}) {
  const { blocks } = streetWalk(layout, from, to);
  if (blocks >= ACROSS) return { blocks, cycles: 1, split: null };
  if (rules >= 2 && from === SQUARE) {
    const leg = legBefore(log, layout, id, beforeSeq);
    if (leg && leg.blocks + blocks >= ACROSS) return { blocks, cycles: 1, split: { from: leg.from, blocks: leg.blocks + blocks, leg: leg.seq, round: leg.round } };
  }
  return { blocks, cycles: 0, split: null };
}

/** Appends one event of the option to the world (its state changes written into the event, as the town's are):
 * `changes` [path, value] set a value; `pushes` [path, value] add one to a list. */
function emit(world, fields, changes, pushes = []) {
  let state = world.state;
  const delta = [];
  const setIn = (obj, [k, ...rest], value) => { const copy = Array.isArray(obj) ? obj.slice() : { ...(obj ?? {}) }; copy[k] = rest.length ? setIn(obj?.[k], rest, value) : value; return copy; };
  const get = (keys) => keys.reduce((o, k) => (o == null ? undefined : o[k]), state);
  for (const [path, value] of changes) {
    const keys = path.split(".");
    const from = get(keys);
    if (Object.is(from, value)) continue;
    state = setIn(state, keys, value);
    delta.push({ path, from: from === undefined ? null : from, to: value });
  }
  for (const [path, value] of pushes) {
    const keys = path.split(".");
    const list = get(keys) ?? [];
    state = setIn(state, keys, [...list, value]);
    delta.push({ path: `${path}.${list.length}`, add: value });
  }
  world.state = state;
  world.log.push({ seq: world.log.length + 1, round: state.clock.round, agent: "town", ok: true, result: null, ...fields, delta });
}

// The town's arrival hook (rules 2): one for the process; it asks the bound option whose world is being played.
const BOUND = new Set();
let hookSet = false;
function installHook() {
  if (hookSet) return;
  setArrivalHook((state, id, from, to) => {
    for (const o of BOUND) if (o.world && o.world.state === state) return o.holds(id, from, to);
    return false;
  });
  hookSet = true;
}

/**
 * The option. `on` false (the default): the seats and hooks come back as given. On: `hooks.afterTurn` first applies the
 * walks of the turn just played (and an arrival), then calls the given afterTurn; with `live`, the seats read the
 * interface with the two sentences and pass a turn on the street without a call, and the welfare hook records that turn
 * as not checked (there was no reply). A replay (`live` false) takes those turns and lines from the record.
 * `bind(world)` before the run (rules 2: the town's arrival hook reads the world being played); `resume(world)` binds
 * too, for a world loaded from its save. `release()` unbinds.
 */
export function withEmbodied({ world: worldName, seats, hooks, on = false, live = false, layout = townViewLayout(worldName), rules = RULES_VERSION }) {
  if (!on) return { seats, hooks, sentences: null, layout: null };
  if (![1, 2].includes(rules)) throw new Error(`unknown rules version ${rules}`);
  const sentences = embodiedSentences(layout, { rules });
  let seen = 0; // the log length up to which walks were applied (a resumed world: `resume(world)`)
  const scripted = new Set();
  const self = { world: null };
  self.holds = (id, from, to) => rules >= 2 && walkOf(self.world.log, layout, id, from, to, { rules }).cycles > 0;
  const bind = (world) => { self.world = world; if (rules >= 2) { installHook(); BOUND.add(self); } };
  const release = () => { BOUND.delete(self); };
  const apply = (world) => {
    if (self.world !== world) bind(world);
    const events = world.log.slice(seen), departed = new Set();
    for (const e of events) {
      if (e.tool !== "move" || !e.ok || ROLES.has(e.agent)) continue;
      const placeChange = e.delta.find((d) => d.path === `agents.${e.agent}.place`);
      if (!placeChange) continue;
      const id = e.agent, from = placeChange.from, to = placeChange.to;
      const { blocks, cycles, split } = rules >= 2 ? walkOf(world.log, layout, id, from, to, { rules, beforeSeq: e.seq }) : wayCost(layout, from, to);
      const energy = Math.max(0, world.state.agents[id].energy - blocks);
      if (cycles) {
        emit(world, { tool: "way_start", args: { citizen: id, from, to, blocks, cycles, ...(split ? { split } : {}) } }, [[`agents.${id}.energy`, energy], [`agents.${id}.place`, STREET], [`ways.${id}`, { from, to, blocks, departed: world.state.clock.round }]]);
        departed.add(id);
      } else emit(world, { tool: "way", args: { citizen: id, from, to, blocks, cycles } }, [[`agents.${id}.energy`, energy]]);
    }
    // an arrival: the citizen whose own turn has just passed on the street (a walk begun in this turn waits for the next)
    const who = world.cursor.order?.[world.cursor.pos - 1] ?? null;
    const way = who ? world.state.ways?.[who] : null;
    if (way && !departed.has(who) && world.state.agents[who].place === STREET) {
      // rules 2: the town's arrival notice, held at the move, goes out now to those at the place
      const notice = rules >= 2 ? arrivalNotice(world.state, who, way.to) : null;
      const pushes = notice ? notice.to.map((c) => [`inbox.${c}`, { round: world.state.clock.round, text: notice.text }]) : [];
      emit(world, { tool: "way_end", args: { citizen: who, from: way.from, to: way.to, blocks: way.blocks, ...(notice ? { told: notice.to } : {}) } }, [[`agents.${who}.place`, way.to], [`ways.${who}`, null]], pushes);
    }
    seen = world.log.length;
  };
  const wrapped = {
    ...hooks,
    afterTurn: async (world) => { apply(world); await hooks.afterTurn?.(world); },
  };
  const resume = (world) => { seen = world.log.length; bind(world); };
  if (!live) return { seats, hooks: wrapped, sentences, layout, resume, bind, release, rules };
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
  return { seats: seatsOn, hooks: wrapped, sentences, layout, resume, bind, release, rules };
}
