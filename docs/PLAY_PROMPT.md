# PLAY_PROMPT — the owner's game on `claude/dm-prompt-diet-1`: into the mine, on the DM's lighter page

For the owner, on the owner's own computer: paste the prompt below into a Claude Code session opened in the project folder (the
checkout the sandbox runs from). It needs Docker running, Node 24 and pnpm (`docs/SANDBOX.md`), and in `.env.local` a key
for the game master (the OpenRouter key, or the Anthropic one), **`FAL_KEY`** (maps, towns, battlefields) and
**`OPENAI_API_KEY`** (the scenes at eye level; without it the scenes fall back to Nano). The play costs the DM's turns
(Opus 5.5 writing and Opus 5.5 keeping the records: $0.07–0.45 a turn in MERGE_ROUND_3's mine and fight runs, the
fight turns at the top; on a long campaign the new page about halves a quiet turn — $0.75 and $0.53 for the first two
turns of DM_PROMPT_DIET_1's 200-turn stand against $1.54 and $1.02 on the page before; a turn with a roll still reaches
$1) and the pictures.

What `claude/play-5` adds to the game since play-2b: the dungeon level on a 5-ft grid (DUNGEON_1), the loot ledger —
things seeded per level, found, held, told (LOOT_1), levels earned by XP and beats with the «Level up» card
(LEVELING_1), fights with a contour, morale, the telegraph and the killing blow (FIGHT_FEEL_1), and the DM's «this
turn» card (MERGE_ROUND_3): at most three lines of what must not go unsaid this turn. A search is laid out by the server
before the DM writes, so the DM's first paragraph tells what was found.

What `claude/dm-prompt-diet-1` changes (DM_PROMPT_DIET_1, on top of play-5): **the page the writer reads each turn.**
Its default is now page P6 with layer L1 (`docs/CLOUD.md`, «The DM's page»):
- a **facts table** closes the page: the day and hour, the place, who is here, the purse, what is due and to whom, the
  promises — the DM checks its words against it;
- people by **presence**: whoever is in the scene whole, whoever was named this session in short, everyone else one line;
  the canon as a digest of pages the DM opens when it needs one (`recall`);
- **scene folds**: when the party moves on, rests or lets an hour pass, the bookkeeper writes the closed scene in 100–150
  words; the DM reads the folds of this session and the last two scenes word for word;
- short **handles** (`p12`, `n3`) instead of record IDs; the writer's tools only by situation;
- layer **L1**: the DM's how-to-write in nineteen short lines (twelve words or fewer each).
- The writer's page on a long campaign: ≈49k tokens (was ≈176k). The old page stays one setting away (the campaign's
  DM options `dietPage: "P0"`, `dietLayer: "L0"`; ask Claude Code to set it if turns read worse).
- A «what should we do?» line to a companion still runs on the old page (it uses the single loop).

The prompt for play-5 is in git history (this file, before DM_PROMPT_DIET_1).

---

```
Owner request: put my sandbox on claude/dm-prompt-diet-1 and help me play my campaign into a mine — a level on the grid, a search,
a fight, the loot, a level-up — then collect what I saw. Talk to me in RUSSIAN, briefly, one step at a time; tell me
what to click.

Hard rules: sandbox only (the Supabase project «personal-rpg-console-sandbox», ports 4432x; the sandbox app on :3100) —
never my real project and never port 3000. Never print, log or commit a key; never write .env.local yourself (only say
whether each key is present or missing). Nothing to main. My campaign's text is mine and the repository is public: never
commit or push my world, my hero, my turns, the DM's words or the DM's hidden layer; never paste them into a log, a test
or a note. The only file of mine that goes into the repository is docs/runs/dm-prompt-diet-1-owner-notes.md, and it holds MY words
about the game — never the game's words, never a line of dialogue.

1. Update the sandbox, keeping its data. In the sandbox's checkout: git fetch origin claude/dm-prompt-diet-1, git checkout
   claude/dm-prompt-diet-1, git pull, pnpm install. Check .env.local: a game-master key, FAL_KEY, OPENAI_API_KEY — say only present
   / missing for each. Then run
     node --test tests/dm-prompt-diet-1-diet.test.mjs tests/merge-round-3-migrations.test.mjs tests/merge-round-3-upgrade-path.test.mjs tests/merge-round-3-turn-card.test.mjs tests/merge-round-3-decisions.test.mjs tests/loot-1.test.mjs tests/leveling-1-loop.test.mjs tests/fight-feel-1-loop.test.mjs tests/dungeon-1.test.mjs
   and tell me they pass (a failure that is only Windows line endings — CRLF — is the known environment difference).
   Start the sandbox with the real game master: node scripts/sandbox-start.mjs (NOT --reset, NOT --fake). It keeps my
   campaigns; on the way up it runs «supabase migration up --local», which lands the nineteen migrations added since
   play-2b by itself (the last three are MERGE_ROUND_3's: 202612120104 saves carry the loot ledger, 202612120105 a
   take-back keeps the DM's answer, 202612120106 the claim's fence). If it stops on a migration, show me the last lines
   and stop. The browser opens at http://127.0.0.1:3100/campaigns.

2. The DM settings for my game. Open my campaign → «Настройки» (Settings):
   - «Ведущий» → «Подробнее»: «Писатель» = Opus 5.5, «Учётчик» = Opus 5.5; «Глубина писателя» = «высокая»,
     «Глубина учётчика» = «высокая».
   - «Глубина по сцене»: от «высокая» до «очень высокая» (high → extra high: quiet scenes at high, tense scenes and
     fights at extra high; the range steers the writer, the bookkeeper keeps its own «высокая»).
   - «Бой: если партия пала» = «сохранения» (Saves); «Добивающий удар — мой» = on.
   - «Правила и кости»: «Система правил» = D&D 5e (levels and the loot budget read the 5e sheet; without it they stay
     off); «Показывать сложность (DC)» = on.
   - The loot pace is «generous» — the default; there is no switch, nothing to change.
   Then make one manual save («Сохранения» → «Сохранить»), named «before the mine».

3. Into the mine. In play, say it in my own words — «спускаемся в шахту» (or a cave, a crypt). The DM lays the level
   with its dungeon tool; open the «Карта» (Map) tab: the level is there as soon as it is laid, and I see only what the
   torch has lit. To walk: click a cell, or drag the leader — the walk is written into the action box; Enter sends. A
   door, a stair or a thing writes its own words. Tell me once, then let me play.
   What to look at (new on claude/play-5 and claude/dm-prompt-diet-1) — tell me how each reads, one line each (it goes
   under d in my notes):
   - the DM's memory on the lighter page: ask «какой сегодня день и что у нас на сроке?» — the answer should match the
     journal; a person met earlier this session should be remembered; walking out of a place closes the scene;
   - a search: «обыскиваю …» — the server searches before the DM writes; the DM's first paragraph should tell what was
     found, each thing as a thing (what it is made of, its mark), and a story fragment in one piece;
   - a fight: the DM should name who goes for whom, have a backup plan, let a foe run when the fight turns, and when my
     blow drops a real foe, stop on «Как ты хочешь это сделать?» (the killing blow is mine);
   - the «Новый уровень» (Level up) card: it waits like the Roll button; I press it when I choose — a rest, a quiet beat;
     the server rolls the hit die, the DM tells the moment in a line or two;
   - loot I hold that has more story: asking about it (Arcana, History) should give the next piece.

4. Flagging a turn: when a turn reads wrong, press «?» (Вопрос ведущему) and write one line starting «FLAG:» — what was
   wrong, in my words. (The flag button is a later stage; for now the out-of-game question is the flag.)

5. I play. About twenty turns: down into the mine, at least one search, one fight, the loot, and the level-up when it
   comes. Remind me once to load «before the mine» at the end and check that the level and the loot are as they were.
   Screenshots, into a folder OUTSIDE the repository (keep a list: file → what it shows): the level on the Map tab, a
   search turn, a fight turn, the «Новый уровень» card, the sheet with a found thing.

6. After the play, ask me, one question at a time, and write MY answers word for word into
   docs/runs/dm-prompt-diet-1-owner-notes.md (create it from the headings below; nothing else goes into that file):
   a. The mine: did the level read as a place? What did the torch show and hide?
   b. The search: was what I found told — in the story, first — or did I have to ask?
   c. The fight: who ran, who begged, who finished whom; did the killing blow come to me?
   d. The new things of step 3, one line each.
   e. The level-up: did the moment feel earned, and did the DM tell it well?
   f. Every «FLAG:» line I wrote, in order, with one line of why.
   g. The lighter page: did the DM forget anything it knew (a name, a date, a promise, a debt)? Did its prose change?
   At the top of the file: the date, how many turns, the DM settings as set in step 2.

7. Commit ONLY docs/runs/dm-prompt-diet-1-owner-notes.md on a new branch claude/dm-prompt-diet-1-owner-notes (from
   claude/dm-prompt-diet-1) and push it (git push -u origin claude/dm-prompt-diet-1-owner-notes). Before committing, show me the file and wait for my «да». Tell me
   the branch name. Stop the sandbox only if I ask.

Budget: my play only (the DM's own calls and the pictures, as any session of mine); no extra paid run.
```

The planner reads back: `docs/runs/dm-prompt-diet-1-owner-notes.md` on `claude/dm-prompt-diet-1-owner-notes`, and the screenshots the owner
took.
