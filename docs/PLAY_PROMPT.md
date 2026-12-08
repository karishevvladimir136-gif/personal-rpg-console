# PLAY_PROMPT — the owner's test game on `claude/play-2b` (one local session)

For the owner, on his own computer: paste the prompt below into a Claude Code session opened in the project folder (the
checkout the sandbox runs from). It needs Docker running, Node 24 and pnpm (`docs/SANDBOX.md`), and in `.env.local` a key
for the game master, **`FAL_KEY`** (maps, towns, battlefields — Nano Banana Pro) and **`OPENAI_API_KEY`** (the scenes at
eye level — GPT Image 2.5 Sunburst; without it the scenes fall back to Nano). The play costs the DM's turns (about
$0.30–0.90 a turn on Opus 5.5, rising as the campaign grows, plus about $0.75 of preparation) and the pictures (the three
looks and the map twin about $0.10–0.25 once; each place about $0.05 for a scene, $0.15–0.30 for a map or a town).

This prompt replaces two older ones, kept for the record: `docs/PLAY_PAINTED_PROMPT.md` (ENGINE_2D_3A's look step and the
painted previews) and `docs/PLAY_CONTENT_PROMPT.md` (DM_LAYER_2's short campaign to the first arc end). Both are folded in
here: the painted surface and the content layer are now one game on one branch.

---

```
Owner request: put my sandbox on claude/play-2b and help me play one short campaign of my own on the play surface, to its
first arc end, then collect what I saw. Talk to me in RUSSIAN, briefly, one step at a time; tell me what to click.

Hard rules: sandbox only (the Supabase project «personal-rpg-console-sandbox», ports 4432x; the sandbox app on :3100) —
never my real project and never port 3000. Never print, log or commit a key; never write .env.local yourself (only say
whether each key is present or missing). Nothing to main. My campaign's text is mine and the repository is public: never
commit or push my world, my hero, my turns, the DM's words or the DM's hidden layer; never paste them into a log, a test
or a note. The only file of mine that goes into the repository is docs/runs/play-2-owner-notes.md, and it holds MY words
about the game — never the game's words, never a line of dialogue.

1. Update the sandbox. In the sandbox's checkout: git fetch origin claude/play-2b, git checkout claude/play-2b, git pull,
   pnpm install. Check .env.local: a game-master key, FAL_KEY, OPENAI_API_KEY — say only present / missing for each. If
   FAL_KEY is missing, stop and tell me how to add it (docs/SANDBOX.md, «Play with a real AI game master»). Then run
     node --test tests/merge-play-2-dm.test.mjs tests/merge-play-2-gl.test.mjs tests/merge-play-2-pipeline.test.mjs tests/merge-play-2-surface.test.mjs tests/dm-layer-2.test.mjs tests/two-hands-1.test.mjs tests/effects-1.test.mjs tests/merge-play-2b.test.mjs tests/merge-play-2b-grid.test.mjs tests/merge-play-2b-dm.test.mjs tests/merge-play-2b-surface.test.mjs
   and tell me they pass (a failure that is only Windows line endings — CRLF — is the known environment difference).
   Start the sandbox with the real game master: node scripts/sandbox-start.mjs (not --fake). The browser opens at
   http://127.0.0.1:3100/campaigns.

2. A new campaign through the wizard — my own words, no template. Ask me for: the world in a few paragraphs; my hero in
   «Кто вы?» with TWO things in the backstory the hero would bite on every time (a person, a debt, an oath, a loss); and in
   «Пожелания к приключению» one line about the length: «короткое первое приключение, часа на два, ходов двадцать» (that
   makes the first arc end soon). DM: «Opus пишет — Opus записывает». At step «DM», under «Облик этого мира» / «The look of
   this world»: I write how my world looks, press «Нарисовать три облика», wait, pick one, press «Взять этот облик» — the
   world's map twin is drawn from it too. Then the first scene and «Играть».
   Make a folder OUTSIDE the repository for my screenshots (e.g. ~/rpg-play-2-shots/). Save 01-looks.png (the three looks)
   and 02-picked.png (after the pick).

3. Before my first turn, check and tell me only COUNTS (never the text): in the sandbox database, the campaign's DM state —
   places on the seed table and how many of each kind (empty / small / thread / big), fronts, whether a villain and an act
   plan are on record. If there is no seed table, stop and tell me: the prep did not write the layer.

4. The play screen is the surface: the picture (the map, the town, the place or the fight) with the ribbon beside it (the
   DM's reply; the text box at its foot). The slider at the top has three positions — 2D (picture 70 / ribbon 30), hybrid
   (50 / 50), classic (the old text screen). Play in 2D; tell me once how to switch, so I can try the other two. A click on
   a thing opens its verbs (look · take · use · talk · go) and writes the sentence; Enter sends. I can always type instead.
   Known: in the first minutes of a new campaign the DM prepares its hidden layer in the background (about 2–3 minutes);
   if it lands just after a turn, the next send says «Campaign records changed» — my words stay in the box: tell me to
   press «Try again» once (nothing is lost, nothing is paid twice).
   What to look at (new on claude/play-2b) — tell me how each reads, one line each (it goes under h in my notes):
   - the effects: in a fight, a spell or a blow plays on the grid (the bolt, the burst, the hit) and in the room;
   - the flip: a fight opens top-down; V (on a phone, the button) flips to the room at eye level and back; on a wide
     screen the room is a small corner card;
   - the rulers: cell numbers along the top and left of the battle grid; the hover says «(x, y) · name»; typing
     «go to (7, 3)» marks that cell;
   - the register: Settings → «Рассказ / Narration: plain · literary» (plain by default) — a few turns in each.

5. I play. Three sittings of about twelve turns are enough; I end each with «Закончить сессию» and continue with
   «Продолжить». Remind me, at least once each:
   - Break into three doors that have nothing to do with my errand — a house, a shed, a cellar — and search them properly.
     After each I tell you in one line, in my words, what was there.
   - End a session and come back: look for what MOVED while I was away — a sign in the world I did not cause.
   - Ignore one trouble I was shown, and act against another; see which one grows.
   - Come back to a person I was rude or kind to earlier and see how they stand with me.
   - Talk to someone by clicking them («поговорить») at least once.

6. Screenshots, into my folder outside the repository (keep a list: file → what it shows):
   - every place on arrival — once as it first appears (before the painting lands) and once painted: NN-place-<name>-a.png,
     NN-place-<name>-b.png;
   - the region map once (NN-region.png) and a town once (NN-town-<name>.png) — first frame and painted;
   - one fight: its start, and one attack with its roll card and damage card (NN-fight-*.png);
   - one talk window (a person clicked, the verbs, my words, the reply in the ribbon) (NN-talk.png);
   - the three slider positions once each (NN-layout-2d.png, -hybrid.png, -classic.png);
   - for the style check: the region, a town and one scene of the same land, one screenshot each (NN-style-region.png,
     NN-style-town.png, NN-style-scene.png) — do the two painters (maps and scenes) read as one game?

7. After the first arc ends (the errand done or lost and my account given — or about turn twenty), I play a few turns of
   what comes next. Then ask me, one question at a time, and write MY answers word for word into
   docs/runs/play-2-owner-notes.md (create it from the headings below; nothing else goes into that file):
   a. The three doors: what was behind each? Did any feel like the DM put something there because I looked?
   b. What moved between sessions? Did I see it, or was I told it?
   c. Where did it sag — a turn, a scene, a stretch where nothing pulled?
   d. The second arc: did it come out of what I did in the first, or out of nowhere? Name the thing it grew from.
   e. The villain: do I have a guess yet? From what?
   f. The DM's «Содержание» block (docs/runs/dm-layer-2-report.md, read aloud by me): which line would I word otherwise?
   g. The pictures, screenshot by screenshot: what was out of place — a thing not where the story put it, something drawn
      the story does not have, a place drawn as the wrong kind of place, a town that looks wrong, the look drifting between
      the maps and the scenes, text or a signature in a picture, hotspot dots too loud or too quiet. One line per
      screenshot; «nothing» where I say nothing was wrong.
   h. The surface: the ribbon, the cards (roll, damage, gained/lost), the turn toast, the slider — what helped, what got in
      the way.
   At the top of the file: the date, how many turns, the look I picked in my own words (not the world's text), and which
   slider position I played in.

8. For the planner, the measure — numbers only. Export the campaign's journal (journalOf in
   scripts/eval/dm-layer-2/journal.mjs) to a file OUTSIDE the repository and run
     node scripts/eval/content-metrics.mjs <that journal.json>
   If it does not run against the sandbox as it stands, say so and give me the counts you can read from the DM state
   instead: doors read, empty-seed flags, floating secrets per session, fronts' clocks before and after each session,
   disposition changes. Put the table into one message I can forward. Do not add a verdict of your own.

9. Commit ONLY docs/runs/play-2-owner-notes.md on a new branch claude/play-2-owner-notes (from claude/play-2b) and push it
   (git push -u origin claude/play-2-owner-notes). Before committing, show me the file and wait for my «да». Tell me the
   branch name. Stop the sandbox only if I ask.

Budget: my play only (the DM's own calls and the pictures, as any session of mine); no extra paid run.
```

The planner reads back: `docs/runs/play-2-owner-notes.md` on `claude/play-2-owner-notes`, the metrics table of step 8
beside the model player's tables in `docs/runs/dm-layer-2-report.md`, and the owner's screenshots by his own hand.
