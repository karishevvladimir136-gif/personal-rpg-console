# ENGINE_2D_0: can a game engine render 2D Live? (report)

- **Embeds in our page:** A **yes**. B **not run**: `summer install` failed (details below).
- **Takes live state and returns a click:** A **yes**. The page posts the battle state, the scene redraws, and a click on a legal cell puts «Иду в клетку (6, 8), 5 фт.» in the action box. A click on an illegal cell writes nothing. B **not run**.
- **Build size and cold load:** A: the build is 39.9 MB on disk, 10.97 MB over the wire (gzip). It loads cold in **3.4 s** and warm in 3.6 s (headless Chromium, local server). B **not measured**.
- **Browsers:** A: Chromium 159 passes (WebGL 2, Compatibility renderer, single-threaded, no special headers). Godot's docs on Firefox and Safari are quoted below. B: Summer's docs describe a WebGPU + JSPI template, but the 0.8.8 web template on Summer's CDN calls itself WebGL 2 (quoted below). No browser test.
- **What Summer sent off the machine:** `summer install` made 2 connections, and `strace` found no direct sockets:
  - **api.github.com** ×1, refused with 403 by this session's GitHub policy
  - **www.summerengine.com** ×1, Summer's gateway: 2.3 KB up. The contents were not visible (TLS); the CLI says it sends usage data.
  - Not Summer itself: my own metadata reads (www.summerengine.com ×1, downloads.summer.games ×2) and the npm registry for the CLI package.
  - Nothing was opened, indexed or exported, because the editor was never installed.
- **Summer's licence:**
  - The engine's additions are proprietary, with no source code: «The Proprietary Modules are licensed, not sold» (EULA 4.2).
  - Godot's code stays MIT: «IN ANY CONFLICT THE OPEN SOURCE LICENSE CONTROLS» (EULA 4.3).
  - Exported games are free: «Summer charges no fee, revenue share, per-seat, per-install or export fee on Exported Games» (Runtime 3.5).
  - The runtime is tied to games made with their export feature: «You must not use the Runtime for any purpose other than operating your Exported Games» (Runtime 4.4).
  - Research use: «not stated».

Branch `claude/engine-2d-0` from `origin/claude/play-1` (a9eabd0c). Nothing went to `main`. No paid call, no key used, no account created.
Third-party code sits beside the repo, never in it: `../godot-4.7.2` (official 4.7.2, SHA-512 checked) and `../summer` (CLI 4.9.2).

## Part A: plain Godot (works)

**Pieces:**
- `engine/live2d-godot/`: a Godot 4.7.2 project in the repo. It has one scene (`battle_map.tscn`) and four small scripts:
  - map, bridge, layout and input
  - overlay: features, light and sight shading, the grid, legal moves, hover
  - token: a disc with initials, an HP bar for foes, an "active" glow, a reach ring, a downed cross, and a 0.45 s glide when a token moves
  - hud: the hover cell's cost in feet

  The ground is a `TileMapLayer` whose four tiles are generated in code. There are no store or third-party assets.
- Compatibility renderer only, and nothing Summer-specific. The project holds no state: everything arrives at runtime.
- `src/lib/live2d/engine/engine-state.ts` builds the state message from the battle model's `BattleView`. It is pure and tested. The message holds:
  - the grid and features
  - the tokens, with HP from `hpOf`
  - `reach`: foes within 5 ft
  - `moves`: the hero's legal cells. A cell counts only when it is the hero's turn, it is reachable through `moveCost` within the feet left, no wall is in the way, and no token stands on it. Each cell carries its **intent text**.
  - the shading cells
- The intent wording now lives in one place, `moveIntent()`. The React map (`battle-map.tsx`) calls it too, so the two renderers cannot drift apart.
- `/preview/live2d/engine` sits beside the React `/preview/live2d/battle`.
  - It is behind the flag **`LIVE2D_ENGINE_PREVIEW=1`** and returns 404 without it (checked).
  - It uses synthetic fights only (`?fight=ford|lair&round=N&lang=ru|en`).
  - The build is served by Next from `public/preview/live2d/engine/build/`. That folder is **gitignored**; `pnpm engine:export` rebuilds it with the pinned Godot.

**The mechanism that worked** (iframe + `postMessage` + `JavaScriptBridge`; same origin only; every message is a JSON string):
1. The scene starts in the iframe.
   - `JavaScriptBridge.get_interface("window")` gets the page's window, and `create_callback(_on_message)` makes a callback. The script keeps a reference to it, as Godot's docs require.
   - It registers the callback with `window.addEventListener("message", cb)`.
   - It sends `{"type":"ready","engine":…,"renderer":"gl_compatibility"}` with `window.parent.postMessage(json, origin)`.
2. The page answers `ready` with `{"type":"state","state":EngineState}` and sends it again whenever the round changes.
   - The scene checks `event.origin`, runs `JSON.parse_string(event.data)`, repaints the tiles, syncs the tokens (they glide) and redraws.
   - After the next frame it echoes `{"type":"drawn","seq":…,"layout":…}`.
3. A left click (a tap on phones) on one of `moves` sends `{"type":"intent","text":<that move's intent, verbatim>,"cell":[x,y]}`.
   - The page accepts it only if that text and cell are among the moves it sent (`acceptIntent`), then appends it to the action box.
   - A click on any other cell sends nothing. The scene never composes words and decides nothing.

**Web export:**
- Stock template `web_nothreads_release.zip`, with `variant/thread_support=false`, so **no COOP/COEP headers and no SharedArrayBuffer** (`crossOriginIsolated` was false and it ran).
- Renderer: Compatibility (OpenGL ES 3.0 over WebGL 2). Emscripten 4.0.20, single-threaded.
- Export takes 4 s headless.

**Headless check** (`scripts/engine-2d-check.mjs`, Chromium 159, `next start` on port 3217, production build): **ok = true**.

| Check | Result |
|---|---|
| Scene loads and reports `ready` | 3.2 s cold |
| State drawn (`drawn.seq` = page's seq) | 3.4 s cold; 3.6 s warm; 3.2 s at phone width |
| State update redraws (round 1 → 2) | seq 101 → 102, pixels changed, tokens glided to the new cells |
| Click on a legal cell (6, 8) | action box: «Иду в клетку (6, 8), 5 фт.» |
| Click on an illegal cell (19, 0) | nothing written |
| Requests to other hosts | none |

**Screenshots:**
- `docs/runs/engine-2d-0/godot-1-round1-desktop.png`: the hero's turn; 105 legal cells lit; shallows, boulders and the hut.
- `godot-2-round2-redrawn.png`: the next state; tokens moved; not the hero's turn, so no cells are lit.
- `godot-3-click-intent.png`: the hover cost «5 фт», with the intent in the action box (full page).
- `godot-4-phone.png`: 390 px wide; it fits, but tokens are small. It would need the React map's zoom and pan.

**Measures:**

| | A (stock Godot 4.7.2) |
|---|---|
| Build on disk | 39.86 MB: `index.wasm` 39.5 MB, `index.js` 280 KB, `index.pck` 18 KB, icons and worklets ≈ 40 KB |
| Over the wire (gzip by `next start`) | 10.97 MB cold: wasm 10.19 MB, js 70 KB, pck 18 KB |
| Cold load to first drawn state | 3.4 s (local server, headless Chromium, software GL) |
| Warm load | 3.6 s. Everything was fetched again (HTTP 200, 10.2 MB): Next serves `public/` with `Cache-Control: public, max-age=0`. An immutable cache header for the build is a one-line fix for ENGINE_2D_1. |

The engine's fixed cost is about 10 MB over the wire and about 3 s to start; our scene itself is 18 KB.

**Browsers.** Tested: Chromium 159 headless, which passed. In the same browser `navigator.gpu` exists, but it gives no WebGPU adapter unless started with `--enable-unsafe-webgpu`; JSPI is present. From Godot's docs (https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_web.html, 4.7):
- «Godot 4 can only target WebGL 2.0 (using the Compatibility rendering method). Forward+/Mobile are not supported on the web platform… Godot currently does not support WebGPU, which is a prerequisite for allowing Forward+/Mobile to run on the web platform.»
- «Safari has several issues with WebGL 2.0 support that other browsers don't have, so we recommend using a Chromium-based browser or Firefox if possible.»
- «The single-threaded export works very well on macOS and iOS too, where it always had compatibility issues with multiple threads exports.»
- Threads: «Godot 4 web exports use SharedArrayBuffer… requiring… `Cross-Origin-Opener-Policy: same-origin` `Cross-Origin-Embedder-Policy: require-corp`». This applies only with thread support on; we export without threads.
- Firefox-specific notes: «not stated».

What this means:
- Firefox and Chromium: WebGL 2 is present, and the single-threaded build needs nothing more.
- Safari (macOS and iOS): it runs, with the documented WebGL 2 caveats. Not tested here.
- A WebGPU-only build (Summer's documented web target) would currently fail where WebGPU is missing or off.

## Part B: Summer Engine (blocked at install)

What happened (every command went through `scripts/engine-2d-netlog/summer-run.sh`):
- The wrapper sets up a clean environment, so no `APP_*` key reaches Summer.
- `HOME` points beside the repo (`../summer/home`).
- All HTTP(S) goes through a local CONNECT log proxy (`netlog-proxy.mjs`), which records each host and byte count and chains to the session proxy.
- `strace` records `connect`/`sendto` to catch anything that bypasses the proxy.

The steps:
1. CLI `summer-engine@4.9.2` (npm, MIT, no install scripts; inspected before install) went into `../summer/cli`.
2. `summer install --path ../summer/engine --yes` failed: «Fetching latest Linux release info... Could not resolve a Linux release artifact (HTTP 403).»
   - Summer's Linux installer has one source: `https://api.github.com/repos/SummerEngine/SummerEngine/releases` (from the CLI's `engine-install.js`). The installer's other routes need an engine binary or an artifact URL that someone already has.
   - This session's GitHub policy refuses that repository, and attaching it was refused («not found … or no access»), so the repository may not be public.
   - Summer publishes desktop builds only for macOS and Windows (0.8.8, from `www.summerengine.com/api/desktop/releases`).
3. No project was opened and no export was made, so steps 6–7 (opening, `summer_export_game`, the headless check, measures) did not run. No account was needed up to this point.
   - The docs say «Building and playing games needs no sign-in» (docs.summerengine.com/essentials/installation).
4. Not done on purpose: exporting our project with the stock Godot editor and Summer's published template.
   - Summer's runtime is licensed only «as embedded in Games you export from the Platform or the Editor» (Runtime 1.1, 1.4(c)), and «You must not use the Runtime for any purpose other than operating your Exported Games» (Runtime 4.4).
   - I read the template's own profile file, then deleted my local copy of the template.

**Network log** (`docs/runs/engine-2d-0/summer-netlog.jsonl`; `strace` found **0 direct sockets**: every connection went to the log proxy):

| Command | Hosts (connections) | Up / down |
|---|---|---|
| `npm view` / `npm pack` / `npm install summer-engine@4.9.2` | registry.npmjs.org (17) | 127 KB / 9.5 MB |
| `summer --version`, `summer --help` | none | 0 |
| `summer install --path ../summer/engine --yes` | **api.github.com** (1, refused 403), **www.summerengine.com** (1, Summer's gateway; contents not visible. The CLI's notice at that run: «Summer collects usage data to improve its tools… No prompts, code, file names or project names. Opt out: SUMMER_NO_TELEMETRY=1») | 4.2 KB / 13 KB |
| My reads of Summer's metadata: desktop releases, template manifest, web template | www.summerengine.com (1), downloads.summer.games (2) | 2.5 KB / 11.6 MB |
| My probes of the release page and tags | github.com (3, refused) | 2.2 KB / 11 KB |

Not measured, because the editor never ran: what opening a project sends. The docs say a lot leaves the machine:
- Project indexing: «When you open a project, Summer indexes it» (docs.summerengine.com/ai-tools/rag-search). «Project intelligence is a server-side feature. When files change, Summer chunks them, computes embeddings, and stores those chunks together with their file paths so search and context selection can run over them.» (docs.summerengine.com/knowledge-base/project-intelligence)
- The security page's table (docs.summerengine.com/security/overview):
  - «A search index of your project (source chunks, file paths, file metadata and embeddings) | When Project Intelligence indexes your project | turbopuffer»
  - «Usage events, such as "project opened" | While you use Summer Studio and the desktop Editor | PostHog (EU)»
  - «Error and crash reports | … | Sentry (EU)»
- EULA 7.3: «The Software does not offer a setting that turns usage telemetry or crash reporting off.»
- EULA 7.2 points the other way: «does not scan or upload your local projects except when you expressly use a feature that requires it».

**Renderer requirement** (from the docs and the files):
- The docs (docs.summerengine.com/publishing/export) say: «`summer_export_game` builds it on Summer's **WebGPU** web template (`web_summer_jspi_release.zip`), with threads off, for projects on the Forward+ or Mobile renderer; it refuses Compatibility projects.»
- CLI 4.9.2 asks for `web_summer_jspi_release.zip`.
- Summer's CDN manifest for 0.8.8 (`downloads.summer.games/engine-templates/0.8.8/manifest.json`, `"godotVersion": "4.7.2.stable"`) lists only `web_nothreads_release.zip`/`_debug.zip` for web (sha256 checked). That template's own profile reads `{"schema":"summer.web-template-profile.v1","executionProfile":"summer-web-compat-v1","webgpu":false,"webgl2":true,"javascriptEval":false,"threads":false,…}`. Its loader has both WebGPU/JSPI and WebGL 2 code paths.
- So the docs, the CLI and the CDN disagree. Our project is Compatibility, which the documented exporter refuses. Its copy would have to switch to Forward+ for B.

**What Summer can do at runtime, beyond authoring:**
- The CLI and MCP drive the **editor**: `run`, `events`, `preview` (the running game in the editor), `tool`. Nothing controls an exported game.
- Runtime 5.2: «the Runtime, as shipped by the export process, does not transmit End User data to Summer».
- Runtime 8.4: «Exported Games receive no Platform services».
- AI inside games (Summer Router) «works on games published on Summer Games… In the editor and in Local Play every call answers `unavailable`» (docs.summerengine.com/router/overview).

**Licence** (www.summerengine.com/legal/*, read 2026-12-01; Godot: MIT):
- **The engine's additions:**
  - «The Proprietary Modules are licensed, not sold.» (EULA 4.2)
  - «the MIT License for the Godot-derived Engine and Editor code… IN ANY CONFLICT THE OPEN SOURCE LICENSE CONTROLS» (EULA 4.3)
  - «The summer-engine CLI and MCP Server are open source under the MIT License. The MIT License does not require Summer to publish the source code of its modifications.» (Third-party notices 3.2)
  - «The desktop app is free proprietary software.» (/source-status)
- **The runtime and exported games:**
  - «Summer charges no fee, revenue share, per-seat, per-install or export fee on Exported Games» (Runtime 3.5)
  - «You own your Game content» (Runtime 6.2)
  - «You must not extract the Runtime or any Proprietary Module from an Exported Game, and you must not distribute the Runtime standalone, as part of a software development kit, game engine, template, tool or library» (Runtime 4.3)
  - «You must not use the Runtime for any purpose other than operating your Exported Games, including as a general-purpose rendering, physics, networking or AI library in other software.» (Runtime 4.4)
  - «You must not modify, patch, hook or create derivative works of the Runtime's Proprietary Modules» (Runtime 4.2)
- **Research use:** «not stated». The only research clause is «Good-faith security research…» (EULA 5.4).
- **Commercial use:** games may be sold on «Steam, the Epic Games Store, itch.io, GOG, direct download» (Runtime 3.2). Terms §4 forbids using the service «to create competing products or services».
- **Training on prompts** (the documents contradict each other):
  - The privacy policy (/privacy §3) allows training «unless… (3) you have not enabled Privacy Mode… Free accounts do not have access to Privacy Mode and are subject to (3) by default».
  - The AI terms (/legal/ai-terms 5.1) say the opposite: «Summer does not use, and does not permit Third-Party Providers to use… (b) your Prompts… to train Foundation Models».
- **Godot:** MIT, «Copyright (c) 2014-present Godot Engine contributors», as quoted in EULA 4.4.

## Assets (none taken into the repo)

**Licence terms:**
- docs.summerengine.com/art-system/licensing: «**CC0** (default) | Use, share and remix the asset for any purpose, including commercial games | Nothing. No credit needed»; «**CC BY 4.0** | … | Credit the original creator and Summer»; «**Private** | Only the owner can see and use the asset»; «Asset Store assets marked **Free** follow CC0.»
- The legal Asset Library Terms are narrower:
  - Third-party imports: «Your rights … are exactly the rights the Upstream License gives you.» (3.2)
  - Shared assets come under the «Standard Asset License». It covers use in «the Acquirer's Games and Mods on the Platform» and in «Exported Games of that Game» (6.3), and forbids «use a Shared Asset outside the uses in Section 6.3 without a separate license» (6.4(d)).
  - An asset can be marked «Platform only», which keeps it out of exports (6.5).
- What this means for us: CC0 assets and third-party imports under their own upstream licences could come into our plain-Godot or React renderer. Standard-Asset-License assets would be tied to games made in Summer.

**What the two screens would need:**

| Screen | Needs | Licence to look for |
|---|---|---|
| Battle map | Top-down terrain tileset (grass, dirt, road, shallow and deep water, stone and wood floors; walls and cliffs with autotiles); props (boulders, trees, carts, crates, fences, campfire, torch); tokens (round portrait frames, or top-down sprites one cell in size); UI (turn ring, HP bar, icons for the 5e conditions, area templates); effects (fire, spell circles) | CC0 or CC BY with an upstream source, usable outside Summer; check each asset |
| Region map | A painted or parchment overland base, or an overland tileset (forest, hills, mountains, rivers, roads, coast); settlement and place icons (village, town, keep, ruin, cave, shrine); route line; party marker; fog for the unknown; a label font with **Cyrillic** | Same; for the font, OFL or similar |

## Files and checks

**Files:**
- New: `engine/live2d-godot/*`, `src/lib/live2d/engine/engine-state.ts`, `src/components/live2d/engine/*`, `src/app/preview/live2d/engine/page.tsx`, `scripts/engine-2d-export.mjs`, `scripts/engine-2d-check.mjs`, `scripts/engine-2d-netlog/*`, `tests/engine-2d-state.test.mjs`, `docs/runs/engine-2d-0/*`.
- Changed: `battle-map.tsx` (calls `moveIntent`), `package.json` (`engine:export`), `.gitignore` (the build folders).

**Checks:**
- Focused tests: 5/5 pass.
- Typecheck, zero-warning lint and `next build` pass. ESLint now ignores the generated Godot build folders.
- Full suite: 3,150 tests; 3,120 pass, 28 skipped, **2 fail**. The two failing tests are `mega-dm-bakeoff-completion` and `mega-dm-living-smoke`. They fail the same way on the base a9eabd0c, because they `git show` historical commits that are missing from this clone. Nothing in this stage touches them.

**To try it** (needs the Godot 4.7.2 download beside the repo): `pnpm engine:export`, set `LIVE2D_ENGINE_PREVIEW=1` in `.env.local`, start the app, open `/preview/live2d/engine`. Click «Раунд 2», then go back to «Раунд 1» and click a lit cell.

## Needs the owner

1. **Go on to ENGINE_2D_1** (the three screens on the engine renderer)?
   - Part A shows plain Godot can do it within our rule: the DM decides, the records remember, and the engine only draws and turns clicks into the page's own intent words.
   - The cost: about 10 MB and about 3 s before the first frame, against 0 for the React map. React already draws the same map.
   - My recommendation: **plain Godot only if** the screens need what React cannot do well: tile art at scale, animation, camera and zoom, effects. Otherwise **neither** for now. Use **Summer only as a source of CC0 assets, not as the renderer.**
   - Why not Summer as the renderer: its runtime is licensed only inside games exported by its own tool (Runtime 4.4), the documented web target is WebGPU-only, and opening a project indexes it on Summer's servers.
2. **Part B needs a Linux engine build.** This session cannot download one (GitHub refused SummerEngine/SummerEngine). Pick one:
   - (a) Run B on your own Windows computer with Summer 0.8.8 from summerengine.com/download. A session can do it there if you attach the computer. It needs no account. Telemetry cannot be switched off there (EULA 7.3).
   - (b) Give a Linux artifact URL from Summer (the CLI accepts `SUMMER_ENGINE_URL`).
   - (c) Skip B. The licence and the docs already answer «the part» question: assets yes (CC0), renderer no.
