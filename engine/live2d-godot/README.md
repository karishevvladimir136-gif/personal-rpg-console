# live2d-godot — the battle map on plain Godot (ENGINE_2D_0, Part A)

One scene (`battle.tscn` + `battle.gd`) that draws the battle map from the page's battle-state JSON
(`src/lib/live2d/engine/battle-state.ts`) with Godot primitives — no image assets, no store assets — and posts back
the intent string of the legal cell clicked. Compatibility renderer (WebGL 2.0), threads off.

- **Holds no campaign data.** Names, cells, light, legal moves and intent words arrive at runtime from the page and are
  never written to a project file. `tests/engine-2d-0.test.mjs` checks the project files for campaign words.
- **Godot is not in the repo.** It is pinned beside it: `../godot-4.7.2/` (4.7.2.stable.official.ed1daf0bf, from
  godotengine.org's download mirror), stock web templates in `~/.local/share/godot/export_templates/4.7.2.stable/`.
- **Build:** `scripts/engine/export-godot.sh` → `public/preview/live2d/engine-godot/` (gitignored: it carries Godot's
  wasm). Serve with `LIVE2D_ENGINE_PREVIEW=1`, open `/preview/live2d/engine`.
- **Check:** `node scripts/engine/check-engine-preview.mjs <base-url> godot <out-dir>`.
- **Licence:** this project is the repository's own code. A shipped build includes Godot's runtime (MIT): its copyright
  notice and licence must travel with it (godotengine.org/license).

The contract and the measures: `docs/runs/engine-2d-0-report.md`.
