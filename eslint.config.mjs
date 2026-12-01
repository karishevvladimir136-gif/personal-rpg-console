import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
export default defineConfig([
  ...nextVitals,
  ...nextTs,
  // ENGINE_2D_0: the Godot web exports are generated third-party output (gitignored).
  globalIgnores([".next/**", ".worktrees/**", "next-env.d.ts", "public/preview/live2d/engine/build/**", "public/preview/live2d/engine/summer/**"]),
]);
