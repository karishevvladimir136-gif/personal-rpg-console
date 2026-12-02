import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  globalIgnores([".next/**", ".worktrees/**", ".claude/**", "next-env.d.ts", "public/preview/live2d/engine-godot/**", "public/preview/live2d/engine-summer/**",
    // MERGE_PLAY_2: the TOWN research harness came byte-identical from claude/town-11 (ENGINE_TOWN_0) and may not be edited.
    "scripts/town-*/**"]),
]);
