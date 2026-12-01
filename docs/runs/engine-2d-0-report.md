# ENGINE_2D_0 — can a game engine render 2D Live? — report

Branch **`claude/engine-2d-0-abc`** from `origin/claude/play-1` (a9eabd0c). 2026-12-01. (A parallel session pushed its own
Parts A and B to `claude/engine-2d-0` first; the two histories conflict, so by the owner's choice this one — A, B and C —
sits beside it; nothing of the other is touched.) **No paid call of any kind** (no model,
no picture, no Summer generation; no key used, `.env.local` never written). No Summer sign-in, no Summer account needed
or created. Third-party code pinned beside the repo (`../godot-4.7.2`, `../summer`), never in it. Nothing to `main`.

| | **A — plain Godot 4.7.2** | **B — Summer Engine** | **C — our WebGL2 renderer** |
|---|---|---|---|
| **Embeds in our page** | **Yes** — iframe at `/preview/live2d/engine` | **Partly** — Summer's public web runtime (0.8.8) runs our scene in the same iframe; `summer_export_game` itself **could not run** (no Linux engine available) | **Yes** — a canvas inside the page at `/preview/live2d/gl` |
| **Takes live state, returns a click** | **Yes** — 4/4 headless checks | **No** — the runtime ships with the JS bridge off (`JavaScriptBridge.get_interface` → null; its profile says `javascriptEval:false`); 1/4 | **Yes** — 4/4 headless checks |
| **Build size · cold load** | 39.8 MB raw / 10.2 MB gzip / 7.2 MB brotli (wasm 39.5 MB) · first drawn state **2.5–2.8 s** (engine up 2.1 s) | runtime 45.0 MB raw / 11.5 MB gzip / 8.1 MB brotli (wasm 44.6 MB) · engine up **2.2 s**, never drawn (no state) | renderer **17 KB raw / 6.6 KB gzip**; whole page 0.66 MB · first drawn state **1.9–2.1 s** (first frame 1.3 s after navigation) |
| **Browsers** | WebGL 2.0 (Compatibility), threads off → no COOP/COEP headers. Godot: Safari «has several issues with WebGL 2.0». Tested: Chromium 158 | Public 0.8.8 runtime: WebGL 2.0 like A. The documented export template is **WebGPU + JSPI, Forward+/Mobile only, «refuses Compatibility projects»**; Summer names no browsers («not stated») | WebGL 2.0 only — runs wherever WebGL 2.0 runs, no WebGPU needed. Tested: Chromium 158 |
| **What Summer sent off the machine** | — | CLI: `registry.npmjs.org` (npm fetching the CLI, 25 conns), `api.github.com` ×1 (Linux engine lookup; refused), `www.summerengine.com` ×1 (the CLI's one-time anonymous `cli_first_run` line, 2.4 KB up). **No project file left the machine** (the engine never ran; nothing signed in). Summer's runtime in the browser: **0** off-site requests | — (no third party; 0 off-site requests) |
| **Licence** | Godot: «free and open source software released under the permissive MIT license» | Additions: «The Proprietary Modules are licensed, not sold» (EULA 4.2); Godot code: «IN ANY CONFLICT THE OPEN SOURCE LICENSE CONTROLS» (EULA 4.3). Runtime: only «as embedded in Games you export from the Platform or the Editor» (Runtime License) — «You must not use the Runtime for any purpose other than operating your Exported Games» (4.4) | Ours (this repository); no third-party code |

## The mechanism that worked (A; C uses the same contract in-page)

- **One JSON for every renderer**: `src/lib/live2d/engine/battle-state.ts` builds it from the same battle view the React
  `/preview/live2d/battle` draws (`battle-model.ts` → `battleView` + `hpOf`): grid, features, light and sight per cell
  (our `geometry.ts`), tokens, and the hero's **legal moves with their exact intent words** (`moveIntent`, now also used
  by the React map's drag, so all four surfaces write the same string). A renderer draws and picks; it never composes words.
- **State in (A)**: page → `iframe.contentWindow.postMessage(JSON.stringify({channel:"rpg-live2d-engine", type:"state", state}), location.origin)`.
  In `battle.gd`: `JavaScriptBridge.get_interface("window").addEventListener("message", JavaScriptBridge.create_callback(_on_message))`
  (the callback kept in a member, or it is collected); it checks `event.origin == window.location.origin`, parses
  `event.data` with `JSON.parse_string`, redraws, waits `RenderingServer.frame_post_draw`, then posts `drawn` with the key.
- **Intent out (A)**: `window.parent.postMessage(JSON.stringify({channel, type:"intent", key, text}), window.location.origin)`.
  The page (`engine-preview.tsx`) accepts it only from that iframe and origin, parses strictly (`bridge.ts`), and puts it in
  the action box **only if `text` is one of the current state's legal moves with the same key** (`acceptIntent`) — a
  renderer can show and pick, never invent. Nothing is sent on (preview).
- **Export (A)**: stock `web_nothreads_release` template, Compatibility renderer, threads off → no
  SharedArrayBuffer/COOP/COEP needed. `scripts/engine/export-godot.sh` (11 s) → `public/preview/live2d/engine-godot/`
  (gitignored: it is Godot's wasm). Routes `/preview/live2d/engine` and `/preview/live2d/gl` exist only with
  `LIVE2D_ENGINE_PREVIEW=1` (404 otherwise, checked on `next start`); `/preview/live2d/battle` is untouched.
- **C**: `src/lib/live2d-gl/` — one full-screen fragment shader, one data texture (a texel per cell), tokens as uniforms,
  16 art pixels per cell; materials earth/stone/wood/water/snow chosen by a theme per place kind; fire and water animate;
  text (names, labels) is DOM over the canvas. Click → cell (same layout rule as the Godot scene) → that cell's intent
  from the state → `acceptIntent` → action box.

## Screenshots (`docs/runs/engine-2d-0/`, 2× desktop, 3× phone)

| | A Godot | B Summer runtime | C WebGL2 |
|---|---|---|---|
| Ford, round 1 (hero to act, 105 legal moves) | `godot-ford-1.png` | `summer-ford-1.png` («waiting for state») | `gl-ford-1.png` |
| Lair, round 2 (dark, torch, fire, ledge) | `godot-lair-2.png` | `summer-lair-2.png` | `gl-lair-2.png` |
| After a click on cell (0, 2): «Иду в клетку (0, 2), 30 фт.» in the action box | `godot-lair-2-intent.png` | — | `gl-lair-2-intent.png` |
| Phone 390 px | `godot-phone.png` | `summer-phone.png` | `gl-phone.png` |

Raw results: `godot-check.json`, `summer-check.json`, `gl-check.json`; Summer network log: `summer-netlog.jsonl`.

## Measures (production `next start`, headless Chromium 158, this container)

- **Cold** (fresh context, empty cache; navigation → the renderer acks the state it drew): A 2.45 / 2.65 / 2.77 s,
  10.9 MB on the wire (`next start` gzips the wasm to 10.2 MB), 44 requests. C 1.93 / 1.95 / 2.05 s, 0.66 MB, 41
  requests (the React battle preview: 1.21 MB, 59 requests). B: engine up 2.19 s.
- **Warm** (same context, reload): A 2.58–2.65 s and **10.2 MB again** — Godot's loader re-fetches the wasm (200, not
  304) on every reload; immutable cache headers or its PWA option would change that. C 2.4–5.3 s with ~12 KB
  transferred: the time is the previous WebGL page's teardown and the dynamic server render (TTFB ≈ 0.7 s), not bytes.
  B: engine up 2.17 s.
- Sizes computed offline (gzip -9 / brotli 11) are in the table; a CDN serving brotli would ship A at 7.2 MB, B at 8.1 MB.
- WebGPU: this headless Chromium exposes `navigator.gpu` with an adapter; nothing here needed it.

## Part B — what happened, step by step (network log on for every Summer command)

Every Summer command ran through `scripts/engine/summer-logged.sh`: all proxies pointed at
`scripts/engine/netlog-proxy.py` (one line per connection: host, bytes up/down; npm's registry included), under
`strace -f` (no connection bypassed the logger), `HOME=../summer`. CLI pinned: `summer-engine@4.9.2` (MIT).

1. `summer install` → «Could not resolve a Linux release artifact (HTTP 403)». The CLI's source: on Linux it lists
   `api.github.com/repos/SummerEngine/SummerEngine/releases`; that repository is not reachable with the owner's GitHub
   access either (not public), and Summer's own release feed (`www.summerengine.com/api/desktop/releases`) lists only
   **macOS 0.8.8 (1.58 GB) and Windows 0.8.8**. Summer's download page: «Linux is not offered yet.»
2. A copy of the project, switched to Forward+ as Summer requires, at `../summer/live2d-godot-copy`;
   `summer tool summer_export_game {targets:["web"]}` and `summer_export_templates {action:"list"}` → «Summer Engine is
   not installed on this machine.» `summer status`: not signed in, engine not running. No sign-in was needed to get here.
3. As a documented fallback (not `summer_export_game`): Summer's public template manifest for 0.8.8
   (`downloads.summer.games/engine-templates/0.8.8/manifest.json`, godotVersion 4.7.2.stable) publishes
   `web_nothreads_release.zip`, **not** the `web_summer_jspi_release.zip` that CLI 4.9.2 asks for. Fetched (sha256
   matches the manifest) into `../summer/cdn/`. Its `godot.runtime.json`: `executionProfile "summer-web-compat-v1",
   webgpu false, webgl2 true, javascriptEval false, threads false`. The same Compatibility project, exported with the
   stock 4.7.2 editor onto it as a custom template → `public/preview/live2d/engine-summer/` (gitignored).
   **Licence note:** the Runtime License covers the runtime «as embedded in Games you export from the Platform or the
   Editor»; this fallback exported with the stock Godot editor, so it sits outside that scope. It was a local
   measurement only — never committed or pushed — and the build and the downloaded template were deleted afterwards.
4. Result: it **loads and runs** in our iframe as fast as stock Godot, but the scene logs «Cannot call method
   'addEventListener' on a null value» — the JS bridge is compiled out. The runtime's only page↔engine channel is
   `SummerHostChannel`, a handshake-and-binary protocol for Summer's own services («Past this the game runs with no Host
   and Summer services report player_host_unavailable»), not a game↔page message bridge.
5. **At runtime beyond authoring**: the CLI/MCP drive the desktop editor (scenes, scripts, run, screenshots, `preview`,
   `events`) and Summer's cloud (assets, store, multiplayer). Nothing in it serves a page that embeds a build.

**What left the machine, by host** (`summer-netlog.jsonl`; my own `curl` fetches through the same logger are marked):

| host | when | connections | up | down |
|---|---|---|---|---|
| registry.npmjs.org | npx fetching `summer-engine@4.9.2` (every command) | 25 | 0.15 MB | 10.2 MB |
| api.github.com | `summer install` (Linux release list) | 1 | 2.0 KB | 4.9 KB (403) |
| www.summerengine.com | `summer install`: the one-time anonymous `cli_first_run` line («install id, command name, agent app and operating system») | 1 | 2.4 KB | 8.1 KB |
| www.summerengine.com | my `curl` of the release feed | 1 | 0.9 KB | 9.1 KB |
| downloads.summer.games | my `curl` of the template manifest and the 11.6 MB template | 2 | 1.9 KB | 11.6 MB |

The docs' project-chunk upload («Summer stores chunks of your changed files with their paths») happens when the
**editor** opens a project; the editor never ran here, so it could not be observed. The CLI's telemetry is off with
`SUMMER_NO_TELEMETRY=1`.

## Licences (quoted)

- **Godot** (godotengine.org/license): «Godot Engine is free and open source software released under the permissive MIT
  license» · «the Godot Engine binary that you would distribute with your game is a copy of the "Software" as defined in
  the license, and you are therefore required to include the copyright notice and license statement somewhere in your
  documentation.»
- **Summer — engine additions / desktop app** (/source-status): «The desktop app is free proprietary software. The CLI,
  MCP server, skills, hooks, and plugin manifests are MIT open source.» · «Its source is not public right now.»
- **Summer — EULA** (/legal/eula, effective 2026-09-28): «The Proprietary Modules are licensed, not sold» (4.2) · «IN ANY
  CONFLICT THE OPEN SOURCE LICENSE CONTROLS» (4.3, the MIT Godot code) · «does not offer a setting that turns usage
  telemetry or crash reporting off» (7.3, the desktop software).
- **Summer — the runtime inside an exported game** (/legal/runtime-license, effective 2026-09-28): licensed «as embedded
  in Games you export from the Platform or the Editor» · «You must not use the Runtime for any purpose other than
  operating your Exported Games» (4.4) · «Summer charges no fee, revenue share, per-seat, per-install or export fee on
  Exported Games» (3.5) · «the Runtime, as shipped by the export process, does not transmit End User data to Summer».
  *Correction:* my first research pass missed these two pages and called the runtime licence «not stated»; a parallel
  session on this stage (below) found them; quotes re-checked on the live pages.
- **Summer — commercial / research use** (/terms): «We grant you a limited, non-exclusive, non-transferable license to
  use the Service for your own direct use. This license does not permit you to offer, embed, or redistribute the Service
  (including the CLI, MCP server, or API) as part of any third-party product or platform without a separate commercial
  agreement with us.» · You may not «Use the Service to create competing products or services». Games (/for-ai): «Users
  never owe royalties on shipped games.» Research/evaluation use: **not stated**.
- **Summer — data** (/privacy): «Free accounts: prompts and outputs may be used to improve our models» · (docs,
  privacy-mode) «Free accounts do not have access to Privacy Mode and operate in this mode by default.»
- **Summer — asset store** (docs, art-system/licensing): «Every asset in Summer Studio and the Asset Store carries one
  license.» «**CC0** (default) | Use, share and remix the asset for any purpose, including commercial games | Nothing.
  No credit needed» · «**CC BY 4.0** | … | Credit the original creator and Summer» · «Private | Only the owner can see and
  use the asset». (mcp-asset-search) «Licenses differ by asset». Use outside Summer: «for any purpose»; no page says more.

Full quotes with URLs, and Summer's self-contradictions (Linux; Godot base 4.7.2 vs 4.6.1; WebGPU-only vs
Compatibility-only web; CLI MIT vs Terms §5), were collected in this session's notes; the decision-relevant ones are above.

## Assets — none taken; what the two maps would need (item 9)

| need | battle map | region map | store categories (Summer) | licence |
|---|---|---|---|---|
| ground tiles | earth/grass, stone floor, wood floor, water, snow, rubble | grass, forest, hills, mountains, marsh, coast, snow | tiles-tilesets, terrain, grass, stone, brick, dirt, water, snow-ice, sand-desert | per asset: CC0 (default; «Free» = CC0) / CC BY 4.0 (credit creator + Summer) / Private |
| walls, cover | walls, doors, crates, barrels, boulders, carts | towns, castles, towers, bridges, ruins | walls, doors, crates-barrels, rocks-boulders, buildings, castles, towers | same, check each page |
| tokens | hero/companion/foe tokens, frames, «down» marks | party marker, place marks (town, village, cave, ruin, shrine) | sprites, 2d-art, flags-banners, signs | same |
| light, hazards | torches, fire, traps | — | lights-lamps, hazards-traps | same |
| UI | legal-move highlight, path, area templates, HP bars, condition icons | route lines, labels, fog | (none needed: drawn by us) | — |

Part C needs **none** of these: every pixel is procedural. Store assets matter only if we go A with sprites.

## Part C — what a region map and a scene with hotspots would need (list only, nothing built)

- **Region map.** *The DM's structure (records):* places with kind, knowledge state (known / visited / rumoured),
  connections and distances, the party's position or route — laid out by the existing placement code (`src/lib/map/*`).
  *The renderer's invention:* the land between places, seeded by the region's id — themes per place kind (settlement,
  road, ford/river, forest, hills, mountains, marsh, coast, ruins, cave) as materials, coastline and river wiggle, tree
  clusters, fog over the unknown. **Rule:** invention is unlabelled, unclickable decoration; it may never draw a road,
  place or point of interest the records do not hold. Clicks only on record marks → `placeIntent`.
- **Scene with hotspots.** Keep the painted illustration (pictures kept for scenes); the renderer adds only the POI
  records' hotspots at their normalised positions (glow, outline, hover), and optional ambient light/particles. Clicks →
  `poiIntent`. No procedural invention of objects in a scene.
- **Shared:** the same JSON-in/intent-out contract and `acceptIntent` check; a phone needs zoom/pan (at 390 px the
  labels crowd the tokens in A and C, `*-phone.png`).
- Part C was written in this same session, by the same model as Parts A and B (no model switch was available here).
  The Emberwick demo build was **not opened** in this session; nothing from it is in the repository.

## Verification

- `pnpm typecheck` ✓ · `pnpm lint --max-warnings 0` ✓ (built engine runtimes under `public/preview/live2d/engine-*`
  added to ESLint's ignores) · `pnpm build` ✓ · `tests/engine-2d-0.test.mjs` 5/5 ✓ · full suite (one fresh run): 3,150 — 3,116 pass, 3 fail, 3
  cancelled, 28 skip. One failure was this stage's (`fix-s2-f2`: a 12 px map label under the owner's 13 px floor) —
  fixed, that file 11/11, the new file 5/5, typecheck, lint and build re-run green, C's check re-run 4/4. The other two
  failures (`mega-dm-bakeoff-completion`, `mega-dm-living-smoke`: «fatal: bad object 33c6163…», commits missing from
  this shallow clone) and the three cancellations (`d2a-composition`) reproduce identically on an untouched
  `origin/claude/play-1` worktree in this container: not caused by this branch.
- Headless checks on `next start`: A 4/4, C 4/4, B 1/4 (the bridge), each run three times for A and C.

## Files

`src/lib/live2d/engine/{battle-state,bridge}.ts` · `src/lib/live2d-gl/{battle-shader,battle-renderer,layout}.ts` ·
`src/components/live2d/engine/*` · `src/app/preview/live2d/{engine,gl}/page.tsx` · `src/components/live2d/battle/battle-map.tsx`
(drag uses the shared `moveIntent`; same words) · `engine/live2d-godot/*` · `scripts/engine/{export-godot.sh,
check-engine-preview.mjs,netlog-proxy.py,summer-logged.sh}` · `tests/engine-2d-0.test.mjs` · `.gitignore`,
`eslint.config.mjs` · `docs/runs/engine-2d-0*`.

## Needs the owner

1. **Go on to ENGINE_2D_1 (the three screens on an engine renderer)?** Recommendation: **yes, on C** — our WebGL2
   renderer for the battle map and the region map, the paintings kept for scenes with hotspots on top. It is 6.6 KB
   gzip against 7–10 MB, loads the first state faster, needs no WebGPU, has no third-party licence or data question,
   and already speaks the same contract. **A (plain Godot)** is the fallback if we later want an engine's animation,
   physics or editor; it works today and its licence is MIT. **Summer: neither as renderer nor as authoring tool for
   now** — no Linux engine, its public web runtime has the JS bridge compiled out, its documented web template needs
   WebGPU and refuses Compatibility, its Runtime License ties the runtime to games exported from Summer's own editor,
   the desktop software has no telemetry off-switch, and on the Free plan prompts and code may be used for training. The «part to take» from Summer is at most **assets** (CC0 ones need nothing; CC BY need credit), and
   C needs none.
2. **Only if you want B tested properly:** `summer_export_game` needs the Summer app on your Mac or Windows (0.8.8). No
   Summer account is needed for building or exporting («Building and playing games needs no sign-in»); it was not needed
   here either. Say so and the next session hands you a 10-minute script.
3. Emberwick: unchanged — judged as a fourth column in ENGINE_2D_1 once its engine is published with a LICENSE file.
