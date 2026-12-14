# Give the player time to act

[Review 1](../astra-review-1.md) · [Source c7e7dbff](https://github.com/karishevvladimir136-gif/personal-rpg-console/tree/c7e7dbff8b91e8f9e78f607058802efa15b3c04b) · [Two candidate prompts and replay plan](writer-trial.md). Paths starting with `loop/` refer to `src/lib/gameplay/dm-loop/`.

**I would change what the writer has to decide.** Keep judgment about a person's motives, risk, timing and the telling. Move arithmetic, permission to commit, visibility, pending decisions and proof of delivery into the harness. Give the writer the facts that matter at the instant a choice is still open.

**Keep adventure a promise of the fantasy game.** A lighter writer still owes the player a real mystery, a chance to encounter wonder and answers they can act on. [The second shift](adventure.md) shows where the current prep can fail, how to preserve the session minimum and why an efficient hero should get a better outcome.

## What reaches the model

I captured the first writer request of a scripted split turn in each language on a fresh synthetic PGlite campaign. Default P6, L0, fixed tools, plain, single player. These are `loop/tokens.ts` estimates of the first system block. They exclude tool schemas, the rest of the page and provider overhead.

| Component | Russian | English |
|---|---:|---:|
| Entire first block | 11,256 | 7,579 |
| Writer role, included above | 9,178 | 6,216 |
| Table rules, already inside the role | 5,376 | 3,591 |
| Turn examples | 531 | 395 |
| Lean text including checks, fight and movement | 587 | 404 |
| Entire first block with L3 instead | 10,841 | 7,307 |
| Entire first block in the proposed quiet-scene trial | 1,695 | 1,069 |

`loop/context.ts:870–895` keeps the old role and examples across L0–L3. Even the shortest of those four trims less than 4% here. The trial replaces the role and examples as well, preserving the installed doctrine, language line and owner style. It is an offline text assembly exercise. It omits specialist guidance and has no demonstrated quality or price advantage. P6's two pages already did valuable work on long histories (`docs/runs/dm-prompt-diet-1-report.md:76–93`).

## Five places to intervene

1. **Resolve contradictions first.** `loop/roles.ts:178,185–186,192–232` and `loop/roles-ru.ts:133,140–141` tell the writer it has two tools. The request lists six. The sample makes the hero's stealth roll, enters a room and speaks in third person. The actual check contract stops on `ask_check` and L0 addresses “you” (`tools.ts:437–452`, `lean-layer.ts:25–42`). Derive capability text from the same tool manifest. Move the worked examples into tests. Keep schema order stable for caching. Generate company rules explicitly before replacing prose that `company.ts:210–219` currently matches by string.
2. **Give a campaign ownership of its conventions.** `loop/roles.ts:75–77,91,109–115` and `loop/roles-ru.ts:40–42,56,91` still require a patron sign, an obligatory false lead, magic and a deeper arc secret. I checked that the pure simulation prefix keeps these beside its “no plan and no secrets” line in both languages. Ask for a patron sign only with a patron and a relevant event. Let a mistaken witness be wrong for a reason. Move genre preferences into campaign prep. Preserve explicitly chosen table rules.
3. **Separate language from gameplay.** `loop/context.ts:875–895`, `lean-layer.ts:54–77`. With six synthetic passages, off/five/all produced identical writer system text in each language. Legacy control included 0/5/6. The English period switch left the default first block unchanged. Literary mode removed the lean check, movement and second-person lines along with style. Some similar rules remain elsewhere. Render style and examples independently, show the effective selection in Settings, and keep procedural rules identical. Localize labels before inserting content. A literal second line beginning `Avoid: North Road` in a Russian player's input became `Чего избегать: North Road` in the writer message (`context.ts:1007,1073–1083`).
4. **Finish the outcome before handing back control.** In `docs/runs/chaos-run-1/turns/11.json`, `14.json` and `15.json`, the public text continued for 191, 223 and 236 trimmed characters after “What do you do?” All three logged `blow_untold`. See the repair path in `loop/two-pass/runtime.ts:614–621`. Keep streaming the scene. Hold a closing question until the accepted outcomes have been told. If a repair arrives, insert it before that question. Use the same ordering for live text, saved history and replay. Often the scene itself hands over the turn.
5. **Let the harness own the private handoff.** In the scripted gate check, a writer following “write nothing after it” needed a second writer request just for the ledger, plus one bookkeeper request. Supplying the same ledger within the first scripted response took one writer and one bookkeeper request. Both committed the same public text, pending check, two minutes and zero dice. See `loop/two-pass/runtime.ts:488–504,543–550`. Try a structured private field on the terminal call. Receipts supply mechanical facts. Preserve new people, offscreen intentions and other information absent from receipts. Retain the old fallback for incomplete or older turns. The scripted transport does not establish what every live provider can emit.

## Architecture I would play

**Before the turn.** Build one compact view of the situation from the saved state. A direct question, the active promise to this person, the owner's correction and any pending check take precedence. Pin those separately from optional atmosphere. Use the existing three-line card for optional reminders (`loop/turn-card.ts:28–36,70–83`). The 150-token facts table can currently run out before promises or dated pins (`loop/diet/facts.ts:54–76`). Avoid a new model call on every turn.

**During play.** The DM decides whether uncertainty matters, what a person wants and which change deserves the player's attention. The server already resolves visibility, bonuses, natural results, inspiration and wound bands (`loop/execute.ts:382–387,512–538,614–619,652–661`). Return the relevant consequence with the result. Let the writer describe it. For new irreversible actions, validate the proposed change against the turn's working state before asserting success. Keep the bookkeeper for changes the tools missed, with conflicts made explicit. Free speech and unanticipated actions stay open.

**At the next decision.** Advance waiting, travel or exploration to the earliest event that could change the declared plan. Include a concrete intervention window. “Wait for the boat” stops when the boat can be hailed. “When it draws level, hail it” includes the hail. A clear walk to the mine ends at the mine. If nothing matters, pass the time. Use known schedules and geography, and let the DM propose unplanned interruptions. The engine cannot infer every meaningful choice from keywords.

**Give improvisation weight.** Distinguish established facts, live descriptions and unresolved possibilities. If a baker mends a torn sleeve with green thread and the player asks to borrow it, keep the thread in the scene and let the baker answer. The moment the player relies on a detail, preserve it with its source. Put consequential claims through the existing records first. A detail cannot retroactively become evidence of guilt just because the player suspects it. The writer gets room to invent a world the player can use.

**Between encounters.** Store the event, its witnesses and what each could learn. A person can be mistaken. Keep the private first-person voice already in `loop/inner-voice.ts:1–7`. Give the speaker one current desire, one relevant memory and a reason to tell or withhold. Let an old decision change access, price, trust or timing. Sometimes nothing comes back. Avoid tuning for the number of hooks.

## Order and cost

| First slice | Player-visible difference | Engineering estimate |
|---|---|---:|
| Snapshot final requests, correct examples and capability text, separate style switches | A style change leaves turns and checks intact | 1–2 days |
| Trial a compact writer on quiet scenes, with the old path selectable | More room for the answer, fewer imported habits | 2–3 days |
| Test a single handoff and private check payload | No result arriving after the player's cue, fewer avoidable requests | 3–5 days |
| Wait at the quay and branch the old debt encounter | A chance to intervene and a consequence that depends on who knew | 3–5 days for fixtures and a narrow prototype |

These are planning estimates. The trial depends on preserving the save and resume guarantees in the [architecture review](architecture.md). No provider costs or speed gains assumed.
