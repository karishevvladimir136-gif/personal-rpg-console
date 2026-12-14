# Would the smart hero still get an adventure?

[Review](../astra-review-1.md) · [DM design](dm-design.md) · [App c7e7dbff](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/c7e7dbff8b91e8f9e78f607058802efa15b3c04b). File references below start at `src/lib/gameplay/dm-loop/`.

**Keep the adventure guarantee.** For a fantasy campaign I would keep a deeper truth per arc and at least one encounter with magic that has a history and an open question per normal session. Give the player something worth doing right away. A player can solve it early, turn it down or spend the evening with a friend. Respect all three choices.

## Where a prepared adventure can disappear

Synthetic probes of the actual functions, with fixed inputs and no model. These demonstrate possible states, not their frequency or the cause of any past session.

| Finding | Reproduction |
|---|---|
| **Three clues, three forbidden locations.** | `hidden-layer.ts:102–148,203–225`, `seeds.ts:55–73,109–143,213–221`. I put tickets at a quay, a passenger list at a mill and a crossing tally at a bridge. In a fresh region of 12 places, those three first, `drawPrepSeeds` rolled 1, 1, 1, 1000, 110, 290, 390, 450, 515, 660, 820, 900. All three stayed in the private text. All three doors forbade clues. Even an attempted fill left them empty. The same draw accepted the evidence in the big and two thread rows. That tests storage only. A writer might also find another source. |
| **An assigned clue can look delivered.** | `hidden-layer.ts:196,268,309`, `arcs.ts:172–183`. I ran `prepWrites` with three villain clues. Before turn one, the first already had arc 1. Only two appeared in the next brief's list of clues still owed. The full villain record retained all three. Separately, `parsePrep` accepts a truth alone. |
| **An arc can expire before its offer.** | `arcs.ts:82–91`. With a ten-turn act plan, ten committed game turns and no offer or ending recorded, `arcEndOf` reported an end and `arcPrepDue` returned true. This makes the next prep eligible. It does not prove that a live game moved on. |

In an [earlier synthetic play study](../dm-layer-2-report.md?plain=1#L129-L137), paying a stranger's debt earned a visit, a gift and a discovery in the next arc. The [counters](../dm-layer-2-report.md?plain=1#L99-L101) saw zero consequences and almost one hook per turn. A new name counted. That act of kindness did not.

## Three changes to try

1. **Prepare the answer, then place the evidence.** Small to medium. Reuse the two prep messages. In the first, decide what happened, why this hero would care, what someone will do next, what the hero can earn and which observations would support each essential inference. Roll locations. In the second, bind observations to eligible places, people or events. Check that each required inference has independent routes the hero can actually access. Preserve empty rooms and established facts. Repair missing routes before play. The normal path needs no extra call.
2. **Track what reached the table.** Medium. Extend `content-layer.ts:148–153` with stable clue IDs, assigned sources and a link to the committed public turn containing the evidence. Keep the player's explicit actions and the answers they obtained separately. Never infer understanding from exposure. A missing record on an old save means unknown. Check the session's wonder against public evidence. A planted item alone earns no credit. Log an explicit opt-out separately and carry a short interrupted session across reconnects. A turn budget should trigger a review. Finish an arc on a recorded win, loss or departure with consequences.
3. **Judge from the player's side.** Small offline trial. Give a fresh reader only the public transcript at a scene break. Ask what the hero set out to do, what surprises them, what they could try, and what their last attempt settled. Require evidence from the text. Compare to prep only afterwards. If the player pursued a question twice and learned nothing, look first for a blocked route or an unpaid answer. If they declined or asked for quiet, advance the world only as fictional time passes. Never force a catch-up scene.

Retire mandatory misdirection, strict alternation and enforced delays on a correct solution (`roles-ru.ts:40,56`). A witness can be sincerely mistaken if there is a way to check. Let a few answers stand. Keep pure simulation an explicit separate choice (`roles-ru.ts:91`).

## A playable test · The second shift

Six miners trapped by rising water. The rescue lamps go dark as each miner reaches the surface. The party finds a shortcut and gets all six out. Pay them. How much pump fuel remains depends on how fast they were.

> The last light goes out. Behind the board, twenty-three more lights shine through the cracks. On the brass plates are the names from the memorial outside. Someone rings the old speaking tube.

If the player answers, a man asks them to send his little boy home before dark. The boy is now the grey-haired foreman. Forty years ago a rescue spell slowed time in the lower refuge. It kept the shift alive. Water is approaching the seal.

- The miner below can describe the entrance. An old ventilation plan shows it. Tracing the lamp wires leads there too. Any one route works. An appropriate search gives the lead. A risky shortcut can cost time.
- The lamps are also tools. Each handle bears a compass rose. Unhook one and it points to its miner. The party can find a missing person, prove the signal is live or invent a use we missed. Let the device keep working afterwards.
- If the hero deduces the spell immediately, let them prove it. The next problem is getting people out. If they leave, the foreman can organize a rescue with the remaining fuel. Do not plant the same mystery in the next village.

Replay with a fast rescue, a failed check, an early correct guess, an explicit refusal and a quiet visit after the rescue. Compare the current and proposed approaches with the same world and rolls. A pass preserves the six saved, rewards speed, leaves a discoverable way forward and lets a refusal stand. **This scene and the reader test are proposals, not playtest results.**

## Advice behind the experiment

- [Matt Mercer on preparing a mystery](https://nerdist.com/article/critical-roles-matthew-mercer-the-man-the-myth-the-dungeon-master/) starts with a hook, the affected people and their motives, then considers possible paths.
- [Brennan Lee Mulligan and Mercer at the GM roundtable](https://podscripts.co/podcasts/critical-role/game-masters-of-exandria-roundtable) discuss why a player can want adventure while their hero seeks efficiency, then how to keep critical information accessible (podcast 1:29:32–1:33:53). [Recording](https://www.youtube.com/watch?v=LmZSWKPXhZ4).
- [Mike Shea](https://slyflourish.com/using_the_8_steps_at_the_table.html) opens with an event and a decision. [Justin Alexander](https://thealexandrian.net/wordpress/1118/roleplaying-games/three-clue-rule) prepares redundant clues for essential conclusions and cautions against deliberate false trails.
- [GUMSHOE](https://pelgranepress.com/2016/03/15/giving-out-clues-in-gumshoe/) shows how an apt investigation can yield information without a roll. Its [one-player advice](https://pelgranepress.com/2020/02/03/tips-for-adapting-any-scenario-to-the-gumshoe-one-2-one-system/) gives trusted NPCs a job especially useful here. Let the player talk a theory through with someone who knows only their part.
