// ENGINE_2D_3A: the scene themes of the place kinds added after ENGINE_2D_1's five —
// the renderer's invention per kind (materials, palette, typical light), as in
// themes.ts. `other` stays the honest grey theme for words no kind knows.
import type { PlaceKind } from "../live2d/engine/scene-state.ts";
import type { PlaceTheme } from "./themes.ts";

type Added = Exclude<PlaceKind, "mine" | "village" | "road" | "inn" | "hall" | "other">;

export const MORE_SCENE_THEMES: Record<Added, PlaceTheme> = {
  town: {
    tower: "stone",
    ground: "stone", cover: "wood", difficult: "stone", wall: "stone", elevation: "stone", layout: "street",
    ramps: [
      { name: "ashlar", dark: "#101113", light: "#c4c2ba" }, { name: "red tile", dark: "#1c0806", light: "#d2724e" },
      { name: "timber", dark: "#150c06", light: "#ac7648" }, { name: "cobble", dark: "#111111", light: "#bab4a8" },
      { name: "window", dark: "#2a1200", light: "#ffdc8e" }, { name: "sky", dark: "#070a16", light: "#acc6ea" },
    ],
    lights: [{ name: "street lamp", color: "#ffc870", flicker: 0.15, use: "feature" }, { name: "window glow", color: "#ffbe62", flicker: 0.05, use: "ambient" }],
  },
  temple: {
    tower: "stone",
    ground: "stone", cover: "wood", difficult: "stone", wall: "stone", elevation: "stone", layout: "inside",
    ramps: [
      { name: "pale stone", dark: "#121214", light: "#d6d2c8" }, { name: "copper", dark: "#071410", light: "#6cc2a4" },
      { name: "candle", dark: "#2a1604", light: "#ffe6a0" }, { name: "dark oak", dark: "#140b06", light: "#a6724a" },
      { name: "glass", dark: "#0a0c1c", light: "#8ea6e2" }, { name: "cloth", dark: "#160612", light: "#b45a8a" },
    ],
    lights: [{ name: "candles", color: "#ffd890", flicker: 0.12, use: "feature" }, { name: "window light", color: "#cfe0ff", flicker: 0.02, use: "ambient" }],
  },
  bridge: {
    tower: "stone",
    ground: "stone", cover: "stone", difficult: "water", wall: "stone", elevation: "stone", layout: "open",
    ramps: [
      { name: "bridge stone", dark: "#101113", light: "#bcbab2" }, { name: "river", dark: "#060c16", light: "#86b6d6" },
      { name: "bank grass", dark: "#0a0f07", light: "#97a86c" }, { name: "moss", dark: "#0a1006", light: "#7e9a52" },
      { name: "sky", dark: "#070a14", light: "#b8cbe8" }, { name: "road dust", dark: "#17110a", light: "#d0b88c" },
    ],
    lights: [{ name: "bridge lantern", color: "#ffd488", flicker: 0.25, use: "feature" }],
  },
};
