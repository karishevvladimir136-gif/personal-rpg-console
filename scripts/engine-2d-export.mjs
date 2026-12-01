// ENGINE_2D_0: export the Godot battle-map project (engine/live2d-godot) for the web with the stock template.
// Godot is pinned beside the repo (../godot-4.7.2, self-contained, web templates only); GODOT_BIN overrides.
// Output: public/preview/live2d/engine/build/ (gitignored). No network; no keys.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, rmSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const PIN = "4.7.2.stable";
const beside = join(root, "..", "godot-4.7.2");
const candidates = [process.env.GODOT_BIN, join(beside, "Godot_v4.7.2-stable_linux.x86_64"), join(beside, "Godot_v4.7.2-stable_win64_console.exe"), join(beside, "Godot.app", "Contents", "MacOS", "Godot")].filter(Boolean);
const godot = candidates.find((path) => existsSync(path));
if (!godot) { console.error(`Godot ${PIN} not found beside the repo (${beside}); set GODOT_BIN.`); process.exit(1); }
const version = spawnSync(godot, ["--version"], { encoding: "utf8" }).stdout.trim();
if (!version.startsWith(PIN)) { console.error(`Godot ${version} found; ${PIN} is pinned.`); process.exit(1); }
const out = join(root, "public", "preview", "live2d", "engine", "build");
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const run = spawnSync(godot, ["--headless", "--path", join(root, "engine", "live2d-godot"), "--export-release", "Web", join(out, "index.html")], { stdio: "inherit" });
if (run.status !== 0 || !existsSync(join(out, "index.wasm"))) { console.error("Export failed."); process.exit(1); }
console.log(`Exported with Godot ${version} to ${out}`);
