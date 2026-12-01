# ENGINE_2D_0 — can a game engine render 2D Live? (Godot web export, with Summer Engine beside it) — reconnaissance at $0

Owner (2026-11-30 17:28 → 17:32 LA): «у них же есть 2D — взять у них часть для 2D Live»; after the planner read Summer's
docs (built on Godot 4.7.2; web export on Summer's own WebGPU template, threads off, Compatibility renderer not exportable;
licence of Summer's additions not stated; the editor stores chunks of changed project files on Summer's servers; Free plan
may train on prompts) — «Цена вопроса» — «Давай». The rule from LIVE2D_1 stands over everything: **the DM and the rules decide
what happened; the records remember it; the engine only shows it and turns clicks into intents in the action box.** Text play
keeps working with the engine closed. This stage answers whether an engine can take over the rendering that
`src/components/live2d/*`, `battle/*` and `atlas-map.tsx` do by hand today — nothing more.

Cloud session (`docs/CLOUD.md`, environment `rpg-console`, **Opus 5.5, ultracode off**), branch **`claude/engine-2d-0` from
`origin/claude/play-1`** (a9eabd0c). Report `docs/runs/engine-2d-0-report.md`; screenshots `docs/runs/engine-2d-0/`. English,
briefly. Nothing to `main`. **No paid call of any kind** (no model, no picture, no Summer generation). No key anywhere; the
Summer account, if one is needed, is the owner's — the session asks and waits, never creates one. **Third-party code at a
pinned version beside the repo** (`../godot-4.7.2`, `../summer`), never vendored, never modified, never pushed. **Nothing
from any campaign, hero, diary or voice bank enters the engine project** — the engine project holds scenes, tiles, sprites and
glue only; all state arrives at runtime from our server and is never written to a project file (Summer's editor indexes project
files on its servers). Every Summer command is run with the network log on; what left the machine is in the report.

## Part A — plain Godot (the control)
1. Godot 4.7.2 (pinned release) installed beside the repo; the stock web export template.
2. A Godot project `engine/live2d-godot/` **inside the repo** (ours, MIT-compatible, no Summer-only surfaces): one scene — the
   **battle map** — built from our `battle-model.ts` JSON (grid, tokens, reach, the hero's legal moves), rendered with
   placeholder tiles and sprites (synthetic, drawn by the session or Godot primitives; no store assets yet).
3. State in, intents out: the page passes the battle-model JSON into the running scene (`JavaScriptBridge` / `postMessage`),
   the scene redraws; a click on a legal cell comes back to the page as an intent string that lands in the action box — the
   same contract the React battle screen has today. Document the exact mechanism that worked.
4. Web export (stock template; note threads/SharedArrayBuffer headers needed, renderer used); the build served by the Next
   app as static files at `/preview/live2d/engine`, **beside** the existing React `/preview/live2d/battle`, behind a flag;
   headless check with Playwright: the scene loads, a state update redraws, a click yields the intent; screenshots.
5. Measure: build size, load time cold and warm, browsers (Chromium here; list what WebGL2 vs WebGPU implies for Firefox and
   Safari from Godot's docs — opened and quoted).

## Part B — Summer Engine (the candidate)
6. Install Summer beside the repo (`summer install`); open **a copy** of the same project; export web with Summer's template
   (`summer_export_game`, targets web; their template, not the editor's download); the same headless check; the same measures.
7. Record: what Summer sent off the machine while opening and exporting (network log by host; the docs say chunks of changed
   files are stored for project search); whether the exported build runs where the stock one runs; the renderer requirement
   (WebGPU vs Compatibility); what the CLI/MCP can do at runtime, if anything, beyond authoring.
8. **Licence:** open Summer's licence / terms pages from their site and quote them in the authors' words — the engine's
   additions, the runtime, the asset store, research and commercial use; Godot's MIT beside it. «Not stated» is an answer.
9. **Assets:** read the asset store's licence terms (quoted); take **no** assets into the repo in this stage — list what a
   battle map and a region map would need (tilesets, tokens, UI) and which licences they come under.

## Part C — no engine: a bespoke procedural WebGL2 renderer (the third candidate)
Owner (17:49 → 17:51 LA): xikhar's «Emberwick» — a pixel metroidvania «using Fable 5.2 and fal MCP in a day. Runs in the
browser. No game engine. No libraries. No sprites. Everything is procedural and rendered natively as pixels in real time
using WebGL2.» The planner cloned `xikhar/emberwick-demo` (one `index.html`, 11.4 MB: an importmap of 168 ES modules inlined
as base64, 3.0 MB of JS — `engine/` with its own WebGL2 renderer and a GI pass, `game/` with scenery themes, materials,
flora, a player rig; 202 audio clips as data URIs — the fal part; no LICENSE file and no licence in the code — the planner's earlier «MIT» was a grep match on EMIT/LIMITS, corrected 2026-11-30 17:49). Read it for its shape, **take nothing
from it** (another author's code; not vendored, not copied).
10. The same battle map from the same JSON, drawn by **our own** WebGL2 renderer inside the Next app (`src/lib/live2d-gl/*`,
    TypeScript, no library): tiles and tokens as procedural pixels (materials from a small theme — stone, wood, water, snow),
    the hero's legal moves lit, a click → the same intent string. No sprites, no store assets, no engine. Served at
    `/preview/live2d/gl` beside A and B; the same headless check, the same measures (bundle size, cold load, browsers —
    WebGL2 runs where WebGPU does not).
11. Note what a **region map** and a **scene with hotspots** would need from this path (themes per place kind; where the
    DM's structure ends and the renderer's invention begins) — list only, build nothing more.
12. If the environment offers Fable 5.2 as a session model, Part C may be written by it and the report says so; otherwise
    Opus 5.5 as the rest.

The six lines at the top of the report become **A · B · C** columns. «Needs the owner» adds the third option: the bespoke
renderer for the battle map and the region map, pictures kept for scenes.

## What the report holds
Six lines at the top: **embeds in our page (A yes/no · B yes/no); takes live state and returns a click (A · B); build size
and cold load (A · B); browsers (A · B); what Summer sent off the machine (hosts, counts); Summer's licence (quoted, or
«not stated»)**. Then the mechanism that worked, the screenshots, the measures, the asset list with licences, and
«Needs the owner»: whether to go on to ENGINE_2D_1 (the three screens on the engine renderer) and with which authoring
tool (plain Godot / Summer as accelerator / neither).

## What we expect (recorded, not scored)
Planner: A works (Godot's web export and JS bridge are documented); B exports but its build needs WebGPU and sends project
chunks to Summer's servers; the licence of Summer's additions is not stated on their site; the asset store terms vary per
asset. Owner: «взять у них часть для 2D Live» — whether the part is the renderer or only the assets, this stage says.

## Launch prompt
«Read `docs/stages/ENGINE_2D_0.md` to the end (on `origin/claude/handoff`), `docs/stages/LIVE2D_1.md` «The rule over
everything» and «The slice», and `src/components/live2d/battle/battle-model.ts` on `origin/claude/play-1`. Branch
`claude/engine-2d-0` from `origin/claude/play-1`. Do Part A, then Part B, then Part C, as written; no paid call of any kind; third-party
engines pinned beside the repo, never in it; nothing from any campaign in the engine project; network log on for every Summer
command; the Summer account, if needed, is the owner's — ask and wait. Write `docs/runs/engine-2d-0-report.md` with the six
lines at the top as A · B · C columns; push with the screenshots of all three. Nothing to main. English, briefly.»

## Amendment 1 (2026-11-30 18:06 LA) — the Emberwick author's word
The owner asked the author on X (@xikhar) whether part of the demo's code could be used; the author's public reply, verbatim:
«I haven't pushed the source code, only demo build. You can use things from it if you need. I am planning to open source the
underlying core engine which powers this game as well as the workflow as a skill in the coming days.» What this changes: the
demo build may be **read for its form** without reservation (Part C already does only that). What it does not change: a reply
is a personal permission, not a licence — nothing from the demo build (the 3.0 MB bundled modules, the audio clips, the themes)
is copied into the repository until the author's engine is published **with a LICENSE file**; then it is cloned pinned beside the
repo and judged as a fourth column in the next stage (ENGINE_2D_1), together with his «workflow as a skill». Part C stays as
written: our renderer, our JSON, our code.
