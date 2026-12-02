# Message for the local Claude session: play the content layer — a short campaign of your own to its first arc end

> **Superseded (MERGE_PLAY_2, 2026-12-02):** the owner's test game is now `docs/PLAY_PROMPT.md` on `claude/play-2`, which
> folds this prompt in. Kept for the record.

Send to the local session on the owner's laptop (the one that runs the sandbox), **after** `claude/dm-layer-2` has been
merged with ENGINE_2D_3A and 3B into the play line (the merged branch's name goes into step 1). The stage is
`docs/stages/DM_LAYER_2.md`; its report, with the model player's three sessions, is `docs/runs/dm-layer-2-report.md`.
This is item 14 of the stage: the owner plays it — the wizard, his own world words, a short campaign to its first arc end.

```
Owner request: update my sandbox to the merged branch with DM_LAYER_2 and help me play one short campaign of my own to
its first arc end, then collect what I saw. Talk to me in RUSSIAN, briefly.

Hard rules: sandbox only (the Supabase project «personal-rpg-console-sandbox», ports 4432x; the sandbox app on :3100) —
never my real project and never port 3000; never print, log or commit a key; nothing to main. My campaign's text is
mine and the repo is public: never commit or push my world, my hero, my turns or the DM's hidden layer; never paste
them into a log or a test. In anything you write for the planner, give counts and my own answers to the questions
below — never the DM's private text unless I paste it myself.

1. Update the sandbox. In the checkout the sandbox runs from: fetch, check out origin/<the merged branch>, pnpm install.
   DM_LAYER_2 adds no migration (the layer lives in the DM's private notes). Restart the sandbox app on :3100. Run
     node --test tests/dm-layer-2.test.mjs
   and tell me it passes (a failure that is only Windows line endings — CRLF — is the known environment difference).

2. A new campaign through the wizard — my own words, no template. Ask me for: the world in a few paragraphs; my hero in
   «Кто вы?» with TWO things in the backstory the hero would bite on every time (a person, a debt, an oath, a loss);
   and in «Пожелания к приключению» one line about the length: «короткое первое приключение, часа на два, ходов
   двадцать» — that is what makes the first arc end soon. DM: «Opus пишет — Opus записывает», as I play now. Pictures
   as I like.

3. Before my first turn, check and tell me only COUNTS (never the text): open the campaign's DM state in the sandbox
   database and report — places on the seed table and how many of each kind (empty / small / thread / big), fronts,
   whether a villain and an act plan are on record. If there is no seed table, stop and tell me: the prep did not write
   the layer.

4. I play. Three sittings of about twelve turns are enough; I end each with «Закончить сессию» and continue with
   «Продолжить». What I should do on purpose, at least once each — remind me if I forget:
   - Break into three doors that have nothing to do with my errand — a house, a shed, a cellar — and search them
     properly. After each, I tell you in one line what was there.
   - End a session and come back: look for what MOVED while I was away — a sign in the world I did not cause.
   - Ignore one trouble I was shown, and act against another; see which one grows.
   - Come back to a person I was rude or kind to earlier and see how they stand with me.

5. After the first arc ends (the errand done or lost and my account given — or about turn twenty), I play a few turns
   of what comes next. Then ask me, one question at a time, and write my answers down word for word:
   a. The three doors: what was behind each? Did any feel like the DM put something there because I looked?
   b. What moved between sessions? Did you see it, or were you told it?
   c. Where did it sag — a turn, a scene, a stretch where nothing pulled?
   d. The second arc: did it come out of what you did in the first, or out of nowhere? Name the thing it grew from.
   e. The villain: do you have a guess yet? From what?
   f. The DM's new rules read aloud by me (the «Содержание» block in the report): which line would you word otherwise?

6. For the planner, the measure — numbers only. Export the campaign's journal with the script the stage added and run
     node scripts/eval/content-metrics.mjs <journal.json>
   (the journal builder is `journalOf` in scripts/eval/dm-layer-2/journal.mjs; if it does not run against the sandbox
   as it stands, say so and give me the counts you can read from the DM state instead: doors read, empty-seed flags,
   floating secrets per session, fronts' clocks before and after each session, disposition changes). Put the table and
   my six answers into one message I can forward. Do not add a verdict of your own.

Budget: my play only (the DM's own calls, as any session of mine); no extra paid run.
```

What the planner reads back: the table of step 6 beside the model player's tables in the report; the owner's answers
a–f beside the report's three hand checks; and under «Needs the owner» of the report — the distribution defaults (empty ½ ·
small ¼ · thread 17 % · big 8 %, one or two big a region), the block's wording, the hooks the model's run did not bite.
