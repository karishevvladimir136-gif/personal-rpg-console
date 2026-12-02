# PLAY_PAINTED_PROMPT — the owner's play on ENGINE_2D_3A (a local session)

> **Superseded (MERGE_PLAY_2, 2026-12-02):** the owner's test game is now `docs/PLAY_PROMPT.md` on `claude/play-2`, which
> folds this prompt in. Kept for the record.

For the owner, on his own computer: paste the prompt below into a Claude Code session opened in the project folder.
It needs Docker running, Node 24 and pnpm (docs/SANDBOX.md), and in `.env.local` a key for the game master and
**`FAL_KEY`** (pictures). The play costs the DM's turns (about $0.30–0.50 a turn on Opus 5.5, plus about $0.75 of
preparation) and the pictures (the three looks about $0.09; each scene picture a few cents).

**What this play shows, and what it does not yet.** In the game: the wizard's new «The look of this world» step, and every
picture of the campaign drawn in the look you pick. Not yet in the game: the *obedient* painted layer of ENGINE_2D_2–3A
(the scene and the maps drawn by our renderer as a sketch, painted over by Nano Banana Pro, checked by the ruler) — it
runs only on the preview pages, on synthetic campaigns. Step 6 shows it on the fresh coast campaign written for this
stage, so you can judge it beside your own play. Wiring it into the game is a later stage.

---

> You are in the Personal RPG Console folder on my computer. Do the steps below one at a time and tell me in plain
> words what you are doing and what I should click. Never print a key, never write `.env.local` yourself, never push
> to `main`.
>
> 1. Get the stage's branch: `git fetch origin claude/engine-2d-3a`, `git checkout claude/engine-2d-3a`,
>    `git pull`, `pnpm install`.
> 2. Check that `.env.local` exists and has a game-master key and `FAL_KEY` (say only *present* or *missing*). If
>    `FAL_KEY` is missing, stop and tell me how to add it (docs/SANDBOX.md, «Play with a real AI game master»).
> 3. Start the sandbox with the real game master: `node scripts/sandbox-start.mjs` (not `--fake`). Wait until it
>    says the sandbox is open; the browser opens at http://127.0.0.1:3100/campaigns.
> 4. Tell me to make a **new campaign** with the wizard, in my own words: World (create a world with my words), Hero,
>    Adventure. At step **4 · DM**, under **«The look of this world»**: I write how my world looks, press **«Draw three
>    looks»**, wait, pick one, press **«Use this look»**. Then Next, the first scene, Play. Make a folder
>    `docs/runs/engine-2d-3a-play/` and save, with a browser screenshot tool or by asking me to:
>    `01-looks.png` (the three looks), `02-picked.png` (after «Use this look»).
> 5. Play with me **to the end of the first fight**. Each time the party arrives in a place for the first time, save
>    `NN-scene-<place>.png` (the scene as it first appears, picture and hotspots). Once in the region and once inside a
>    town (if the story reaches one) open the **Map** and save `NN-map-region.png` and `NN-map-town-<name>.png`. Save
>    `NN-fight.png` at the start of the first fight. Keep a short list: place name → file.
> 6. After the fight: stop the sandbox (`node scripts/sandbox-start.mjs --stop`). Start the previews on their own:
>    PowerShell `$env:LIVE2D_ENGINE_PREVIEW="1"; pnpm exec next dev --hostname 127.0.0.1 -p 3107`
>    (bash: `LIVE2D_ENGINE_PREVIEW=1 pnpm exec next dev --hostname 127.0.0.1 -p 3107`). Open and save:
>    - http://127.0.0.1:3107/preview/live2d/scene-gl?set=coast&variant=a&lang=en — the coast campaign's six places
>      painted from their sketches, with the hotspots where the sketch put each thing (step through the states);
>      `pv-scene-<place>.png`;
>    - the same with `variant=b` — the place as our renderer draws it from the records; `pv-sketch-<place>.png`;
>    - http://127.0.0.1:3107/preview/live2d/region-gl?set=coast&lang=en — the coast's region and both towns (places
>      drawn as things, the towns' places inside); `pv-map-<name>.png`.
>    Then stop that server (Ctrl+C).
> 7. Ask me, screenshot by screenshot, **what was out of place**: a thing not where the story or the sketch put it,
>    something drawn that the story does not have, a place drawn as the wrong kind of place, a town that looks wrong, the
>    look drifting between pictures, text or a signature in a picture. Write my words, unedited, one line per
>    screenshot, in `docs/runs/engine-2d-3a-play/notes.md` (a line «nothing» where I say nothing was wrong), and at the
>    top: my world's words, the look I picked, how many turns, and the date.
> 8. Commit the folder on a new branch `claude/engine-2d-3a-play` (from this branch) and push it
>    (`git push -u origin claude/engine-2d-3a-play`). Tell me the branch name. Do not change any other file.

---

The planner reads `docs/runs/engine-2d-3a-play/notes.md` before anything is shown to colleagues («лучше позже, чем
хуёво»).
