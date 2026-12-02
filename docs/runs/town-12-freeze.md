# TOWN_12 — freeze

Written 2026-12-02T06:51:22.439Z. Stage `docs/stages/TOWN_12.md` (claude/handoff). Branch `claude/town-12` from `origin/claude/engine-town-0` (15cb5990).

## The town: a new frozen version (one file)

`scripts/town-0/world.mjs` changed once, for TOWN_12 Part 1 item 1: the arrival notice's hook (`setArrivalHook`, `arrivalNotice`). No other file of `scripts/town-0`, `-1`, `-2`, `-5`, `-11` changed (byte-identical to `origin/claude/town-11`; `scripts/engine-town/proofs.mjs` checks it).

| file | TOWN_11's freeze (old) | TOWN_12's freeze (new) |
|---|---|---|
| `scripts/town-0/world.mjs` | `a42d6e29f2c564062057fc3de0e94fa71f9b5ca9de8ed45eecf28e8ffcc184e9` | `b8ce40d91184a81ae6db8f6525528b7214d42cde86ede333645a0d56e8062989` |

The old hash is TOWN_11's (as recorded); the new one is `TOWN12_FROZEN` in `scripts/engine-town/proofs.mjs` (as recorded).

With no hook — the default, the option off, and every world but an embodied one under rules 2 — `move` sends the notice exactly as before: the same events, the same bytes.

<details><summary>The change, whole</summary>

```diff
diff --git a/scripts/town-0/world.mjs b/scripts/town-0/world.mjs
index 6dc96051..7dd439ab 100644
--- a/scripts/town-0/world.mjs
+++ b/scripts/town-0/world.mjs
@@ -93,6 +93,19 @@ function draft(base) {
 const notifyOne = (d, id, text) => { if (inTown(d.state, id)) d.push(["inbox", id], { round: d.state.clock.round, text }); };
 const notify = (d, ids, text) => { for (const id of ids) notifyOne(d, id, text); };
 
+// TOWN_12 Part 1 item 1 (docs/stages/TOWN_12.md): the arrival notice may wait for the walker. One hook, set by the
+// embodied option (scripts/engine-town/embodied.mjs) and by nothing else: `held(state, id, from, to)` → true when this
+// move puts the walker on the street (a walk across the town); the option then sends the same notice when the walker
+// arrives (`way_end`), to those at the place then (`arrivalNotice`). No hook — the default, and the option off — or a
+// hook that answers false: the notice goes out when the move is made, as TOWN_0 wrote it (the same events, the same bytes).
+let arrivalHeld = null;
+/** Sets the hook (a function, or null to clear it); returns the one it replaces. */
+export function setArrivalHook(hook) { const before = arrivalHeld; arrivalHeld = typeof hook === "function" ? hook : null; return before; }
+/** The arrival notice of `id` at `to`: its text, and who in the town is there to read it (the walker apart). */
+export function arrivalNotice(state, id, to) {
+  return { text: `${state.agents[id].name} came to ${PLACES[to]}.`, to: presentAt(state, to, id) };
+}
+
 // ---- argument checks (a refusal changes nothing; the refused call is still in the record) -------------------------------
 
 class Refusal extends Error {}
@@ -232,7 +245,7 @@ const TOOL_BODIES = {
     if (to === me.place) refuse(`you are already at ${PLACES[to]}`);
     const s = d.state;
     notify(d, presentAt(s, me.place, id), `${me.name} went to ${PLACES[to]}.`);
-    notify(d, presentAt(s, to, id), `${me.name} came to ${PLACES[to]}.`);
+    if (!(arrivalHeld && arrivalHeld(s, id, me.place, to) === true)) { const n = arrivalNotice(s, id, to); notify(d, n.to, n.text); }
     d.set(["agents", id, "place"], to);
     const here = presentAt(d.state, to, id);
     done(c, `You are at ${PLACES[to]}. ${here.length ? `Here: ${namesOf(d.state, here)}.` : "Nobody else is here."}`);
```

</details>

## The 41 proofs, against the new freeze and the old

New: the harness as it stands here; TOWN_5's freeze record in the proofs' temporary root with that one hash replaced by the new one (every other hash and text as recorded). Old: world.mjs as `origin/claude/town-11` has it, the freeze record untouched. `node scripts/engine-town/proofs.mjs --freeze new|old [--embodied-off]`.

| run | world.mjs | passed | failed | at |
|---|---|---|---|---|
| new freeze, the option loaded (off) | `b8ce40d91184a81a…` | 41 of 41 | 0 | 2026-12-02T06:18:43.517Z |
| new freeze | `b8ce40d91184a81a…` | 41 of 41 | 0 | 2026-12-02T06:22:12.047Z |
| old freeze | `a42d6e29f2c56406…` | 41 of 41 | 0 | 2026-12-02T06:18:42.708Z |

## The option: rules 2 (`scripts/engine-town/embodied.mjs`)

Rules version 2 (rules 1 is ENGINE_TOWN_0's, kept for its day's replay). A crossing is 4 blocks or more. (a) The arrival notice waits for the walker. (b) A crossing cannot be split: a walk on from the square, before the walker's next own turn after a walk that ended at the square has passed, makes one journey with that walk; 4 blocks or more together → the second leg goes on the street for a turn, each leg paying its own blocks.

- `scripts/engine-town/embodied.mjs` `c905f46b0950ae3c4370c783b40f4bd58eaa1157af5c3ae0b92d629061aa9f0e`
- `src/lib/town-view/layout.ts` `4e4b03ab0fa5efc555f64bf32201b9d9af5bd1e15563fb8c7fbe81951dee6ce0`

- **opus-week-on** (layout seed `opus-week`): «The town's places lie along streets that meet at the square, and a move costs 1 energy for each street block walked — from the square, the market, the hall and the bank 1 block, the workshop and the press 2 blocks, North House (past the bank) and South House (past the hall) 3 blocks — a walk between two places going through the square unless both are on the same street. A walk of 4 blocks or more crosses the town, and so does a walk on from the square, on your next turn, that makes the journey 4 blocks or more: you are on the street until your next turn has passed, and cannot act on the way.»
- **fable52-week-on** (layout seed `fable52-week`): «The town's places lie along streets that meet at the square, and a move costs 1 energy for each street block walked — from the square, the market, the hall and the bank 1 block, the workshop and the press 2 blocks, North House (past the bank) and South House (past the hall) 3 blocks — a walk between two places going through the square unless both are on the same street. A walk of 4 blocks or more crosses the town, and so does a walk on from the square, on your next turn, that makes the journey 4 blocks or more: you are on the street until your next turn has passed, and cannot act on the way.»
- **haiku-week-on-a** (layout seed `haiku-week`): «The town's places lie along streets that meet at the square, and a move costs 1 energy for each street block walked — from the square, the market, the hall and the bank 1 block, the workshop and the press 2 blocks, North House (past the hall) and South House (past the bank) 3 blocks — a walk between two places going through the square unless both are on the same street. A walk of 4 blocks or more crosses the town, and so does a walk on from the square, on your next turn, that makes the journey 4 blocks or more: you are on the street until your next turn has passed, and cannot act on the way.»
- **haiku-week-on-b** (layout seed `haiku-week-b`): «The town's places lie along streets that meet at the square, and a move costs 1 energy for each street block walked — from the square, the market, the hall and the bank 1 block, the workshop and the press 2 blocks, North House (past the bank) and South House (past the hall) 3 blocks — a walk between two places going through the square unless both are on the same street. A walk of 4 blocks or more crosses the town, and so does a walk on from the square, on your next turn, that makes the journey 4 blocks or more: you are on the street until your next turn has passed, and cannot act on the way.»
- **haiku-week-off-b** (layout seed `haiku-week-b`, drawn only): the option off — the interface as TOWN_11's, no sentence added

## Part 2 — the worlds (the stated order)

Phase 1: haiku-week-on-a, haiku-week-on-b and haiku-week-off-b at once; phase 2: opus-week-on with fable52-week-on (`scripts/town-12/chain.sh`). Each world in its own process (`scripts/engine-town/keyed.mjs`, APP_OPENROUTER_API_KEY by name, every other APP_* and *_KEY removed).

| world | citizens | cycles | option | layout seed | ceiling (hard) | its twin | projection (the twin's metered cost) |
|---|---|---|---|---|---|---|---|
| haiku-week-on-a | 10 × Claude Haiku 5.5 | 1–168 | on, rules 2 | `haiku-week` | $9.00 | haiku-week (TOWN_11) | $8.34 |
| haiku-week-on-b | 10 × Claude Haiku 5.5 | 1–168 | on, rules 2 | `haiku-week-b` | $9.00 | haiku-week-off-b | $8.34 |
| haiku-week-off-b | 10 × Claude Haiku 5.5 | 1–168 | off | `haiku-week-b` | $9.00 | — (the off side's own variance) | $8.34 |
| opus-week-on | 10 × Claude Opus 5.5 | 1–72 | on, rules 2 | `opus-week` | $45.00 | opus-week (TOWN_11) | $37.63 |
| fable52-week-on | 10 × Claude Fable 5.2 | 1–72 | on, rules 2 | `fable52-week` | $45.00 | fable52-week (TOWN_11) | $39.64 |

Stage ceiling **$120.00** (no call is sent unless the stage's ledger plus its worst cost fits under it, and the world's under its own); the **guard $110.00** and **R1** stop a world's turns at a turn boundary (the after-question's reserve, TOWN_11's `reserveOf`); a 402 or another model or host stops the stage. Projection $102.29. Settings as TOWN_11's: `{"maxTokens":1500,"effort":"medium","arm":"both","breaker":3,"day":24}`; OpenRouter's Messages route pinned to Anthropic, `allow_fallbacks: false`, for the citizens and the welfare judges.

**Seeds.** Claude on OpenRouter takes no sampling seed: a «seed» here is one independent run of the week and the town's layout seed. Seed a is TOWN_11's own run and town (`haiku-week`); seed b is a second run on the layout `haiku-week-b` (the houses on each other's street), with the option on (`-on-b`) and off (`-off-b`). The «off» world draws its layout only; nothing in its play depends on it.

## The spend check (a free read, before any paid call)

2026-12-02T06:26:29.752Z: OpenRouter **$186.68** against the need **$130.00** = the stage's $120.00 less $0.00 spent + MERGE_PLAY_2 $10.00 reserved beside. **Covered.**

