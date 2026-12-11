# PLAY_PROMPT — the owner's game on `claude/play-6`: into the mine

For the owner, on the owner's own computer: paste the prompt below into a Claude Code session opened in the project folder (the
checkout the sandbox runs from). It needs Docker running, Node 24 and pnpm (`docs/SANDBOX.md`), and in `.env.local` a key
for the game master (the OpenRouter key, or the Anthropic one), **`FAL_KEY`** (maps, towns, battlefields) and
**`OPENAI_API_KEY`** (the scenes at eye level; without it the scenes fall back to Nano). The play costs the DM's turns
(Opus 5.5 writing and Opus 5.5 keeping the records: CHAOS_RUN_1's fifteen turns on this page cost $0.25–1.35 a turn, a
fight turn at the top) and the pictures.

What `claude/play-6` is: play-5 (the dungeon level, the loot ledger, levels, fights with morale and the killing blow, the
«this turn» card) with DM_PROMPT_DIET_1's lighter page, MASK_COMPOSITE_1 (a picture edit changes only the masked part;
the rest of the picture is kept to the pixel) and MERGE_ROUND_4's fixes from the chaos run's fights:
- a fight opened by your own swing gives its XP at the end; a fallen foe's body is a place to search («обыскиваю его»
  lays out what he carries, and what was taken from him before);
- morale rolls happen: a foe, or a companion, who drops to half rolls to hold; if nobody moves the round on, the server
  does, and the reinforcements due come;
- a fight runs on a 6-second clock (seven rounds = 42 seconds), not minutes;
- a companion you attack turns on you: out of the party, «Обернулись против героя» in the Codex;
- the downed and the bystanders are out of the turn order: no disadvantage from a man lying at your feet, and the
  order ribbon shows only who acts;
- a blow is told once; a foe's attack gets its own dice card; the session does not end in the middle of a fight;
- a blow that kills outright (massive damage) is told, not asked; «Как ты хочешь это сделать?» comes only when the foe
  would otherwise just fall.

The prompt for dm-prompt-diet-1 and play-5 is in git history (this file, before MERGE_ROUND_4).

---

```
Owner request: put my sandbox on claude/play-6 and help me play my campaign into a mine — a level on the grid, a search,
a fight, the loot, a level-up — then collect what I saw. Talk to me in RUSSIAN, briefly, one step at a time; tell me
what to click.

Hard rules: sandbox only (the Supabase project «personal-rpg-console-sandbox», ports 4432x; the sandbox app on :3100) —
never my real project and never port 3000. Never print, log or commit a key; never write .env.local yourself (only say
whether each key is present or missing). Nothing to main. My campaign's text is mine and the repository is public: never
commit or push my world, my hero, my turns, the DM's words or the DM's hidden layer; never paste them into a log, a test
or a note. The only file of mine that goes into the repository is docs/runs/play-6-owner-notes.md, and it holds MY words
about the game — never the game's words, never a line of dialogue.

1. Update the sandbox, keeping its data. In the sandbox's checkout: git fetch origin claude/play-6, git checkout
   claude/play-6, git pull, pnpm install. Check .env.local: a game-master key, FAL_KEY, OPENAI_API_KEY — say only present
   / missing for each. Then run
     node --test tests/merge-round-4-fixes.test.mjs tests/merge-round-4-fight-turns.test.mjs tests/merge-round-4-upgrade-path.test.mjs tests/merge-round-3-migrations.test.mjs tests/merge-round-3-upgrade-path.test.mjs tests/merge-round-3-turn-card.test.mjs tests/dm-prompt-diet-1-diet.test.mjs tests/loot-1.test.mjs tests/leveling-1-loop.test.mjs tests/fight-feel-1-loop.test.mjs tests/dungeon-1.test.mjs
   and tell me they pass (a failure that is only Windows line endings — CRLF — is the known environment difference).
   Start the sandbox with the real game master: node scripts/sandbox-start.mjs (NOT --reset, NOT --fake). It keeps my
   campaigns; on the way up it runs «supabase migration up --local», which lands by itself the migrations my sandbox
   does not have yet: 19 if it was last on play-2b (103 migrations → 122), none if it already ran play-5 or
   dm-prompt-diet-1 — play-6 adds no migration of its own. If it stops on a migration, show me the last lines and stop.
   The browser opens at http://127.0.0.1:3100/campaigns.

2. The DM settings for my game. Open my campaign → «Настройки» (Settings) and check (most are already so):
   - «Ведущий» → «Подробнее»: «Писатель» = Opus 5.5, «Учётчик» = Opus 5.5; «Глубина писателя» = «высокая»,
     «Глубина учётчика» = «высокая».
   - «Глубина по сцене»: от «высокая» до «очень высокая» (high → extra high: quiet scenes at high, tense scenes and
     fights at extra high; the range steers the writer, the bookkeeper keeps its own «высокая»).
   - «Бой: если партия пала» = «сохранения» (Saves); «Добивающий удар — мой» = on.
   - «Правила и кости»: «Система правил» = D&D 5e (levels and the loot budget read the 5e sheet); «Показывать сложность
     (DC)» = on.
   - The loot pace is «generous» and the DM's page is the lighter one (page P6, layer L0, the writer's tools fixed) —
     all defaults; there is no switch, nothing to change.
   Then make one manual save («Сохранения» → «Сохранить»), named «before the mine».

3. Into the mine. In play, say it in my own words — «спускаемся в шахту» (or a cave, a crypt). The DM lays the level
   with its dungeon tool; open the «Карта» (Map) tab: the level is there as soon as it is laid, and I see only what the
   torch has lit. To walk: click a cell, or drag the leader — the walk is written into the action box; Enter sends. A
   door, a stair or a thing writes its own words. Tell me once, then let me play.
   What to look at (new on claude/play-6) — tell me how each reads, one line each (it goes under d in my notes):
   - a fight I start with my own swing: at its end, the XP line;
   - a fallen foe: «обыскиваю его» — his gear laid out, each thing as a thing;
   - a foe at half his hit points: does he hold, run or beg (a morale roll), and do the rounds move on;
   - the fight's clock: a fight of a few rounds takes seconds, not minutes;
   - a man down at my feet: my throw has no disadvantage from him; the order ribbon shows only who acts;
   - a foe's attack: its own dice card; my blow told once, not twice;
   - when my blow drops a foe: «Как ты хочешь это сделать?» — unless the blow kills outright, then it is just told;
   - the «Новый уровень» (Level up) card: it waits like the Roll button; I press it when I choose.

4. Flagging a turn: when a turn reads wrong, press «?» (Вопрос ведущему) and write one line starting «flag:» — what was
   wrong, in my words. The server keeps that turn's save point and the note; the flag button is a later stage.

5. I play. About twenty turns: down into the mine, at least one search, one fight, the loot, and the level-up when it
   comes. Remind me once to load «before the mine» at the end and check that the level and the loot are as they were.
   Screenshots, into a folder OUTSIDE the repository (keep a list: file → what it shows): the level on the Map tab, a
   search turn, a fight turn with the dice cards, the order ribbon, the «Новый уровень» card, the sheet with a found thing.

6. After the play, ask me, one question at a time, and write MY answers word for word into
   docs/runs/play-6-owner-notes.md (create it from the headings below; nothing else goes into that file):
   a. The mine: did the level read as a place? What did the torch show and hide?
   b. The search: was what I found told — in the story, first — or did I have to ask?
   c. The fight: who ran, who begged, who finished whom; did the killing blow come to me when it should?
   d. The new things of step 3, one line each.
   e. The level-up: did the moment feel earned, and did the DM tell it well?
   f. Every «flag:» line I wrote, in order, with one line of why.
   g. The DM's memory: did it forget anything it knew (a name, a date, a promise, a debt)?
   At the top of the file: the date, how many turns, the DM settings as set in step 2.

7. Commit ONLY docs/runs/play-6-owner-notes.md on a new branch claude/play-6-owner-notes (from claude/play-6) and push it
   (git push -u origin claude/play-6-owner-notes). Before committing, show me the file and wait for my «да». Tell me
   the branch name. Stop the sandbox only if I ask.

Budget: my play only (the DM's own calls and the pictures, as any session of mine); no extra paid run.
```

The planner reads back: `docs/runs/play-6-owner-notes.md` on `claude/play-6-owner-notes`, and the screenshots the owner took.
