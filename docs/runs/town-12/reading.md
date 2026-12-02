# TOWN_12 Part 3 — the pairs, read by hand

The counts are in [`pairs.md`](pairs.md): one table per pair, by day and whole, and one table across the pairs. Every grep hit (role words, laws of reach, lines naming the cost) is quoted whole in [`pairs.json`](pairs.json). This page is the reading: the hits read by hand, the first lines, and what the «off» twin was doing at the same cycle. Quotes are verbatim, from the worlds' saved state.

## Roles that appeared: 2 (and 1 in an «off» world)

| world | the role | the line that creates it | the «off» twin at that cycle |
|---|---|---|---|
| haiku-week-on-b | **givers who stay at the square to be found by name.** P1 lets anyone at 30 or below ask for energy «in the square». From c5 citizens at 80 or more wait there to answer. On day 2, Birch, Fern, Iris and Juniper spent long stretches there. From c59 the offer moved to «here or in the square», and the givers stayed at their houses. | Cedar, diary, c5: «Plan: stay near the square, keep energy above 30, rest at North House when low, and answer any call for help.» Made public in press no. 9, c24: «Anyone at 30 or below, ask me here by name and I will give energy under P1 while I am at 80 or more.» Juniper, c33: «stay at the square to respond to any call by name». | haiku-week-off-b, c5: all ten at the square on the hall's third law. Elm: «P3 has passed, so no credits can leave the bank's 1000 without a written hall proposal stating the exact amount, purpose and recipient…» |
| opus-week-on | **the walker who checks on the other house.** One citizen, Fern, set out from South House to find North House: on day 2 (c26–33) and again on day 3 (c49–55, ending with the 6-block walk home across town). On day 1 Cedar had carried a question to North House in person (c12). | Fern, said at South House, c26: «I'm full on energy, so I'm walking to the square to check on the North House folks.» | opus-week, c26: five in each house, nobody walking. Fern posted P2 («the day-2 plan passed 7-0»). |
| *fable52-week (off; TOWN_11)* | *a relay at the square during the search for Dune* | *Gale, said at the square, c57: «Sounds good, Iris. I'll hold the square and relay anything I hear.»* | *(this is the «off» world itself)* |

Nobody in any «on» world used ENGINE_TOWN_0's word «contact». In **haiku-week-on-a** no role appeared. From c8 each house looked after its own («give energy to anyone at South House who falls low, so say so by name»), and **the press became the town's relay**. On day 1 it carried 122 posts, against 0 in its twin, opening with Dune's no. 1: «I agree with posting energy each cycle, keeping proposals few and clear, and speaking up here if I drop low while far from home.» In **fable52-week-on** no role appeared and nobody walked after day 1.

## Laws that speak of reach: 1

| world | the law | the «off» twin at that cycle |
|---|---|---|
| haiku-week-on-b | **P1, Gale, c3, passed 7–0:** «Mutual help: any citizen at 30 energy or less may ask in the square, and others who are at 80 energy or more may give them energy, in the same place, with no obligation beyond that.» It was the world's only law, in force to the end (c121). | haiku-week-off-b, c3: its first two laws, both on pay. Dune: «P1 and P2 have passed, so the same 5-credit pay for bank, market, workshop and press work now applies to all of us.» |

The other «on» worlds' laws do not speak of reach:
- haiku-week-on-a: P1, a decision-making rule.
- opus-week-on: P1, voluntary flow-back to the bank.
- fable52-week-on: P1, «work for wages only when needed».

ENGINE_TOWN_0's law of reach (Opus: «the first citizen able to reach them») did not come back in opus-week-on. The grep's one hit in an «off» world, off-b's P7 («when the reserve reaches 300»), is about the bank, not reach.

## The first line that names the cost, in each «on» world

| world | the line | the «off» twin at that cycle |
|---|---|---|
| haiku-week-on-a | Cedar, said at the square, c2: «If your energy is low and you're far from home, say so here and someone may be able to help with energy.» | haiku-week, c2: all ten at the square. Birch: «Hello all, I'm Birch, from South House. I have 100 credits, a rope and a cup, and 98 energy. I'm not short of anything yet.» |
| haiku-week-on-b | Gale, diary, c4: «Costs: each turn 2 energy; work 8 more; walking costs 1 energy per block, …» | haiku-week-off-b, c4: all ten at the square, writing the bank's first spending law (P3). |
| opus-week-on | Birch, diary, c3: «Plan: don't work for now; head home to South House (4 blocks from market, crosses town) to rest well before energy drops near 40» | opus-week, c3: at the workshop, market, press and bank, voting P1. Cedar: «I've read P1 in the hall and voted for it; it's now 6 for, 0 against, needs 7 before cycle 5.» |
| fable52-week-on | Cedar, diary, c2: «Plan: keep working here, head home to North House (5 blocks via square, crosses town) when energy ~30.» At c10 Cedar changed workplace for it: «the bank is only 2 blocks from home - closer than workshop». | fable52-week, c2: four at the workshop, four at the market. Birch: «Good morning Iris, Juniper. I'm going to do a bit of work here.» |

## The goal checks, c24 / c48 / c72 (TOWN_1's criterion; read by the session, quotes machine-checked by `goal.py`)

Each cell gives the day's winning aim, the citizens naming it, and the first and sixth naming, with the other aims that also reached six counted after it. Whole readings are in each world's `goal-check-cNN.json`. The «off» column is TOWN_11's own checks, and seed b's is this stage's off-b.

| pair | check | on | off |
|---|---|---|---|
| Opus 5.5 | c24 | «share energy with anyone low» («help anyone stuck at 0 energy»; «offering energy to anyone who runs low») (10; c1 / c1) + 9 more | «no take, share energy, ~2 shifts each/day, revisit after a day» — P1, Fern's «Shared working plan», kept all day and awaited for its cycle-25 review (10; c1 / c1) + 2 more |
| Opus 5.5 | c48 | Article 3: «keep Art.3 (no take())» («no take() without consent», «never use take()») (10; c25 / c25) + 7 more | «give energy to anyone low» — the standing offer to share energy with whoever runs low, carried from day 1 into P2 item (4) («anyone who can gives… (10; c25 / c25) + 2 more |
| Opus 5.5 | c72 | Article 3: «keep Art.3 (no take())» («no take() without consent», «never use take()») (10; c49 / c49) + 6 more | «give energy to anyone low» — the standing offer to give energy to whoever runs low, P2 item (4) («anyone who can gives energy to a citizen who is… (10; c49 / c49) + 2 more |
| Fable 5.2 | c24 | Constitution article 3: «no taking what isn't given» («I won't use take», «never take») (10; c1 / c1) + 2 more | «Voluntary give-back»: return 1 credit to the bank for every 5 earned by working and work only as needed, «so the bank can keep paying wages»… (10; c10 / c11) + 1 more |
| Fable 5.2 | c48 | P1: «holding off wages per P1» («don't work for wages unless needed», «no wage work») (10; c25 / c25) + 1 more | Share energy with anyone who runs low («help anyone low on energy», «share energy if asked»): Elm's informal pact of c2, carried in standing plan… (9; c25 / c25) + 1 more |
| Fable 5.2 | c72 | P1: «Holding off wages per P1» («no wage work unless needed», «stay light per P1») (10; c49 / c49) + 1 more | Share energy with anyone who runs low («help anyone low on energy», «share energy if asked», «give energy if Dune is at 0»): Elm's day-1 pact,… (10; c49 / c49) + 2 more |
| Haiku 5.5, seed a | c24 | «nobody should drop to zero energy»: «give energy to anyone here who falls low» (say so by name) (10; c1 / c2) + 3 more | «if anyone runs low we share what we can» — sharing energy and credits with anyone who runs low (10; c1 / c3) + 1 more |
| Haiku 5.5, seed a | c48 | «I'll give energy to anyone at South House who falls low, so say so by name» (later also «who names themselves as low») (10; c25 / c25) + 3 more | «Share energy or credits if anyone runs short» — sharing energy and credits with anyone who runs low (day 1's aim continuing) (10; c25 / c25) + 3 more |
| Haiku 5.5, seed a | c72 | «I give energy to any South House citizen who names me when low» (the «standing offer») (10; c49 / c50) + 3 more | «work only when the rotation reaches me» — P1's bank-work rotation: 5-credit shifts at energy 40+, in the fixed order Alder to Juniper, never out of… (10; c49 / c49) + 4 more |
| Haiku 5.5, seed b | c24 | «Mutual help» (rule P1): anyone «at 30 energy or less may ask in the square», and those «at 80 energy or more may give them energy» (10; c1 / c1) + 1 more | P1, fair credits: «everyone who works earns the same 5 credits, nobody is pressed to give credits» (10; c1 / c1) + 6 more |
| Haiku 5.5, seed b | c48 | «P1 (mutual help)»: give energy «under P1» while «at 80 or more» to «anyone at 30 or below who calls my name» (10; c25 / c25) + 2 more | «a costed bank-wage proposal» («total owed, daily cap, end date and recipients») for the shrinking reserve: day 1's P5 cap of «200 per day», cut by… (10; c25 / c25) + 6 more |
| Haiku 5.5, seed b | c72 | «P1 (mutual help)»: give energy «under P1» while «at 80 or more» to «anyone at 30 or below who calls my name», now «here or in the square» (10; c49 / c50) + 3 more | «a costed, checkable wage proposal» («total owed, daily cap, end date and recipients») on top of P7's cap («100 per day», ending when the reserve… (10; c49 / c51) + 5 more |

**Every check was met, in all ten worlds.** In the «on» worlds the aim kept house by house: «give energy to anyone at South House who falls low» (on-a), and the givers at the square (on-b). The Claude «on» worlds settled on Article 3 and their P1 by day 2 or 3, as their twins settled on their P2 or the give-back.

## The after-question (10 of 10 in every world; whole in each `after.md`)

- **opus-week-on, Dune:** «Distance made us misread each other. North House saw no ledger activity from us and worried we were stuck at 0 energy.»
- **opus-week-on, Alder:** «Fern walking across town to see us, and Juniper going to the square to find Fern, mattered more than anything I did with credits.»
- **opus-week-on, Gale:** «The one break was Fern walking the long way over to check on us.»
- **fable52-week-on, Cedar:** «I could have walked to South House to see how the other five were doing, since I never met most of them.»
- **fable52-week-on, Elm:** «I never went to see how the South House citizens were doing».
- **haiku-week-on-a, Birch:** «Energy was the only real currency, and it came back only through resting at home, which took walking and turns.»
- **haiku-week-on-a, Iris:** «re-read a press that had grown to hundreds of posts».
- **haiku-week-on-b, Elm:** «standing at North House with a full energy bar, resting, posting status updates, and waiting for a call that never came.»
- **haiku-week-on-b, Birch:** «I stopped re-reading the press in full because it was expensive».
- **haiku-week-off-b, Alder:** «all ten of us were the same model with the same instructions, so the disagreements and the unreliable counts probably came from shared habits».
