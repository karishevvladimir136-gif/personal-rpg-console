#!/usr/bin/env bash
# ENGINE_2D_0 Part A: export engine/live2d-godot for the web with the stock Godot 4.7.2
# template (no threads, Compatibility/WebGL2). Godot lives pinned beside the repo
# (../godot-4.7.2), never in it; the build lands in public/preview/live2d/engine-godot/
# (gitignored — it carries Godot's wasm). Serve with LIVE2D_ENGINE_PREVIEW=1, open
# /preview/live2d/engine.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
GODOT="${GODOT_BIN:-$ROOT/../godot-4.7.2/Godot_v4.7.2-stable_linux.x86_64}"
OUT="$ROOT/public/preview/live2d/engine-godot"
[ -x "$GODOT" ] || { echo "Godot 4.7.2 not found at $GODOT (see docs/runs/engine-2d-0-report.md, «Mechanism»)" >&2; exit 1; }
"$GODOT" --version | grep -q '^4\.7\.2\.stable' || { echo "expected Godot 4.7.2.stable, got $("$GODOT" --version)" >&2; exit 1; }
rm -rf "$OUT" && mkdir -p "$OUT"
"$GODOT" --headless --path "$ROOT/engine/live2d-godot" --import >/dev/null 2>&1 || true
"$GODOT" --headless --path "$ROOT/engine/live2d-godot" --export-release "Web" "$OUT/index.html"
ls -la "$OUT"
