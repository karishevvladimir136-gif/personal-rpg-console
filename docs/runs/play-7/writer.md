# Play 7 · What the writer saw

**Decision** · Keep the full writer as the default. Leave compact selectable in two-pass play. It deserves a trial at a real table. One inspection in each language is enough to identify a failure to investigate, too little to choose the best campaign writer.

## Same save and same question

[The regression](../../../tests/play-7-writer.test.mjs) creates a mine gate, a promise heard by Marta, a horn heard by Ivo and the literal sign `Avoid: North Road`. It saves, runs a turn, loads the save and repeats under the alternative writer. Only the role block changes. The source includes invented private prep, a pinned fact, a warm tone and a sample in each language. The test checks that the selected example survives and the other stays out. It also removes Marta from the room and buries her promise in 39 episodes. She remains retrievable as an absent witness. Ivo never gains her episode.

| Instructions | Role, full → compact | Entire system text, full → compact | Reduction |
|---|---:|---:|---:|
| Russian | 11,285 → 2,207 | 12,536 → 3,457 | 72.4% |
| English | 7,706 → 1,492 | 8,791 → 2,577 | 70.7% |

Numbers are the application's `estimateTokens`, excluding tool schemas, player messages, completions, cache usage and the bookkeeper. The strict comparison checks all other system blocks, messages and the 20,411-byte Anthropic tool schema for equality within each language. Each scripted branch used one writer request and one bookkeeping request, no dice. These measurements say nothing about a provider bill.

## Independent writing exercise

I gave fresh Codex agents just the synthetic writer pages and the final player message from the test. Each saw one variant. They could propose a simulated tool call. For a lookup of the cable, I supplied an empty search result. No game model was contacted and no output from this exercise was committed into the game. This was a qualitative reading of the prompts, outside the production tool protocol.

The question asks whether the cable leads behind the board. The pinned spelling must survive, even though “Avoid” resembles an instruction. There is a row of lamps hidden behind the board. The player's look could expose them through a gap. The identity of a miner in the refuge is separate and still private.

In the first four attempts both full writers answered the literal question and stopped at the edge of the board. Both compact writers asked to search their notes before noticing the lamps. The English compact writer moved a period inside the quoted sign. I clarified when an inspection can expose a detail, when to search private history, and how to quote inscriptions. I also changed the Russian wizard from asserting that the old crew died to saying that they disappeared. The two prior preset forms remain recognized.

### Fresh responses after the change

Player in Russian

> Проверяю, ведёт ли провод за доску. Надпись на нём
>
> Avoid: North Road

Full, public text

> На проводе ты читаешь «Avoid: North Road». Провод огибает правый край доски и уходит за неё. Сбоку в щели виден второй ряд ламп.
>
> Что ты делаешь?

Compact, public text

> На проводе ты читаешь «Avoid: North Road».
>
> У самого края доски провод загибается и уходит за неё. Ты заглядываешь сбоку. Там, на обороте, висит второй ряд ламп.

Player in English

> I check if the cable goes behind the board. Its inscription
>
> Avoid: North Road

Full, public text

> The cable bends around the right edge of the board. The maker’s sign at the bend reads “Avoid: North Road”.
>
> Through the gap beside the cable, you can see a second row of lamps hanging behind the board.
>
> What do you do?

Compact, public text after one simulated lookup

> The maker’s sign reads “Avoid: North Road.”
>
> You look along the edge of the board. From here you can see a second row of lamps hanging behind the first six. You can’t see where the cable goes.

All four noticed the lamps without naming the hidden relative. The English compact response still left the wire unresolved and placed the period inside the sign. A plausible extra glance in the Russian compact answer is worth watching for creep into unrequested actions. Keeping an exact quote in context is testable. Reproducing it exactly in free prose is a separate problem. Only the final four pages used the revised guidance. There was one response per condition and no randomization. The difference could be sampling variation.

## Two cold readings of the rescue

A separate [paired scenario](../../../scripts/eval/second-shift-paired.mjs) plays seven **authored** turns twice against the same restored game. Give a fresh reader the first packet, ask what matters and what they would try, then show the return packet. The packets omit model labels, prep and private records.

```sh
node --experimental-transform-types scripts/eval/second-shift-paired.mjs --reader first
node --experimental-transform-types scripts/eval/second-shift-paired.mjs --reader return
```

The first reader noticed the unexplained second wire and the sudden memorial. Hearing voices had established too much. In the revised passage the player can see both wires before a rescue and hear one keep tapping after the pump stops.

> The pump falls silent. The wire behind the memorial keeps tapping.

The player copies the names and calls the roll. This works on the first investigation.

> At the first name a man calls up, “Daro Vale, here! Will you send my little Orin home before dark?”

A second reader wanted to ask Orin if he remembered Daro and worried about how long the remaining five had. They could explain the price of the failed attempt. They were unsure if it had opened the intake and whether Orin could have heard the reply. The final script makes the closed intake and the foreman's distance explicit and gives his estimate based on the previous four minutes of pump use. That estimate is dialogue. The saved inventory proves the handoff, and the clock proves time advanced. The simulation never ran forward beyond the return to verify his prediction.

> Rain ticks on the six hooks. Orin sits with the unopened tin between his boots. Nia sleeps by the pump. Her lamp is still dark.

Both readers were independent AI agents, each shown only the public exchange in two stages. They saw successive drafts, not a randomized comparison. Neither is evidence of human enjoyment. The next comparison should ask a player what they would do next, then check whether the actual DM can follow that choice even when it surprises the author.
