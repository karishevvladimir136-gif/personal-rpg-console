// ENGINE_2D_3A: the scene themes of the place kinds added after ENGINE_2D_1's five —
// the renderer's invention per kind (materials, palette, typical light), as in
// themes.ts. `other` stays the honest grey theme for words no kind knows.
import type { PlaceKind } from "../live2d/engine/scene-state.ts";
import type { PlaceTheme } from "./themes.ts";

type Added = Exclude<PlaceKind, "mine" | "village" | "road" | "inn" | "hall" | "other">;
/** A ramp: its name, its darkest and lightest shade (themes.ts spreads eight shades between). */
const ramp = (name: string, dark: string, light: string) => ({ name, dark, light });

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
  // A ford keeps the battle map's ford materials (battle-state THEMES.ford), so the two never disagree.
  ford: {
    tower: "stone", ground: "earth", cover: "stone", difficult: "water", wall: "wood", elevation: "stone", layout: "open",
    ramps: [ramp("shallows", "#060c16", "#8cc2dc"), ramp("river stone", "#101113", "#b8b6ae"), ramp("bank grass", "#0a0f07", "#9cae6e"),
      ramp("mud", "#140d07", "#a48a62"), ramp("sky", "#070a14", "#b8cbe8"), ramp("stake wood", "#160d06", "#a87a4c")],
    lights: [{ name: "lantern on a stake", color: "#ffd488", flicker: 0.3, use: "feature" }],
  },
  market: {
    tower: "stone", ground: "stone", cover: "wood", difficult: "wood", wall: "wood", elevation: "stone", layout: "street",
    ramps: [ramp("awning red", "#1c0606", "#d65a48"), ramp("awning cream", "#1a1610", "#eee2c4"), ramp("cobble", "#111111", "#bab4a8"),
      ramp("timber", "#150c06", "#ac7648"), ramp("produce", "#0a1006", "#a6c45a"), ramp("sky", "#070a16", "#acc6ea")],
    lights: [{ name: "stall lantern", color: "#ffc870", flicker: 0.2, use: "feature" }, { name: "window glow", color: "#ffbe62", flicker: 0.05, use: "ambient" }],
  },
  gate: {
    tower: "stone", ground: "stone", cover: "stone", difficult: "stone", wall: "stone", elevation: "stone", layout: "court",
    ramps: [ramp("gate stone", "#0e0f13", "#c2c2bc"), ramp("oak and iron", "#140b06", "#9a6c46"), ramp("torch", "#2a0a03", "#ffc660"),
      ramp("moss", "#0a1006", "#7e9a52"), ramp("road dust", "#17110a", "#d0b88c"), ramp("sky", "#070a14", "#b0c4e4")],
    lights: [{ name: "gate torch", color: "#ff9a40", flicker: 0.55, use: "feature" }],
  },
  tower: {
    tower: "stone", ground: "stone", cover: "wood", difficult: "stone", wall: "stone", elevation: "stone", layout: "court",
    ramps: [ramp("tower stone", "#0f1013", "#bcbcb6"), ramp("slate", "#0c0e12", "#909eb2"), ramp("beacon", "#2c1204", "#ffd878"),
      ramp("timber", "#150c06", "#a6724a"), ramp("grass", "#081008", "#94b06a"), ramp("sky", "#070a14", "#b4c8ea")],
    lights: [{ name: "beacon", color: "#ffcf72", flicker: 0.35, use: "feature" }],
  },
  ruin: {
    tower: "stone", ground: "earth", cover: "stone", difficult: "stone", wall: "stone", elevation: "stone", layout: "yard",
    ramps: [ramp("weathered stone", "#0f0f10", "#aeaaa0"), ramp("ivy", "#061006", "#6e9a4e"), ramp("rubble earth", "#130d07", "#9e8660"),
      ramp("lichen", "#141408", "#c4c070"), ramp("grass", "#081008", "#8fae6a"), ramp("sky", "#070a14", "#adc2e6")],
    lights: [{ name: "lantern", color: "#ffc870", flicker: 0.2, use: "feature" }],
  },
  cave: {
    tower: "stone", ground: "stone", cover: "stone", difficult: "stone", wall: "stone", elevation: "stone", layout: "inside",
    ramps: [ramp("cave rock", "#09090a", "#8e8a84"), ramp("wet stone", "#060a0e", "#6e8494"), ramp("torch", "#2a0a03", "#ffb85a"),
      ramp("pool", "#04080c", "#5e8aa4"), ramp("moss", "#060c06", "#5e7e46"), ramp("bone", "#14120e", "#d8ceb4")],
    lights: [{ name: "torch", color: "#ff9a40", flicker: 0.55, use: "feature" }, { name: "light from the mouth", color: "#9fb6d8", flicker: 0.0, use: "ambient" }],
  },
  forest: {
    tower: "stone", ground: "earth", cover: "wood", difficult: "wood", wall: "wood", elevation: "stone", layout: "open",
    ramps: [ramp("pine", "#040c06", "#4e8a4a"), ramp("bark", "#120a05", "#8a6a48"), ramp("needles", "#100c06", "#a08458"),
      ramp("fern", "#060e06", "#86ac5e"), ramp("sky", "#070a14", "#a8c0de"), ramp("fungus", "#160c08", "#d4a274")],
    lights: [{ name: "lantern", color: "#ffd488", flicker: 0.25, use: "feature" }],
  },
  camp: {
    tower: "stone", ground: "earth", cover: "wood", difficult: "wood", wall: "wood", elevation: "stone", layout: "open",
    ramps: [ramp("canvas", "#16130c", "#ddd0ae"), ramp("campfire", "#2c0b04", "#ffc458"), ramp("trodden earth", "#140d07", "#a88a5c"),
      ramp("grass", "#081008", "#8fae6a"), ramp("rope and wood", "#160d06", "#b07c4c"), ramp("sky", "#070a14", "#adc2e6")],
    lights: [{ name: "campfire", color: "#ff9a40", flicker: 0.6, use: "feature" }],
  },
  farm: {
    tower: "stone", ground: "earth", cover: "wood", difficult: "wood", wall: "wood", elevation: "stone", layout: "yard",
    ramps: [ramp("thatch", "#1a1405", "#e2c274"), ramp("barn red", "#1c0806", "#c4644a"), ramp("field", "#0a1006", "#a8c060"),
      ramp("farmyard earth", "#140d07", "#b0905e"), ramp("timber", "#150c06", "#ac7648"), ramp("sky", "#070a16", "#acc6ea")],
    lights: [{ name: "lantern", color: "#ffc870", flicker: 0.2, use: "feature" }, { name: "window glow", color: "#ffbe62", flicker: 0.05, use: "ambient" }],
  },
  harbour: {
    tower: "stone", ground: "stone", cover: "wood", difficult: "water", wall: "stone", elevation: "stone", layout: "street",
    ramps: [ramp("sea", "#040a12", "#7aaccc"), ramp("quay stone", "#101113", "#bcbab2"), ramp("tarred wood", "#0e0905", "#8a6440"),
      ramp("rope", "#14100a", "#cab48a"), ramp("sail", "#16140e", "#e6dcc4"), ramp("sky", "#070a14", "#b4cae8")],
    lights: [{ name: "harbour lamp", color: "#ffd488", flicker: 0.2, use: "feature" }, { name: "window glow", color: "#ffbe62", flicker: 0.05, use: "ambient" }],
  },
  cemetery: {
    tower: "stone", ground: "earth", cover: "stone", difficult: "stone", wall: "stone", elevation: "stone", layout: "yard",
    ramps: [ramp("grave stone", "#0f1012", "#b4b4ae"), ramp("yew", "#040c06", "#4a7a46"), ramp("grave earth", "#120d08", "#8e7a5c"),
      ramp("moss", "#0a1006", "#7e9a52"), ramp("candle", "#2a1604", "#ffe0a0"), ramp("sky", "#070a14", "#a4b8d8")],
    lights: [{ name: "grave candle", color: "#ffe0a0", flicker: 0.3, use: "feature" }],
  },
  dungeon: {
    tower: "stone", ground: "stone", cover: "stone", difficult: "stone", wall: "stone", elevation: "stone", layout: "inside",
    ramps: [ramp("dungeon stone", "#08080a", "#8a8884"), ramp("iron", "#0a0b0e", "#8e949c"), ramp("torch", "#2a0a03", "#ffb85a"),
      ramp("damp", "#060a08", "#5c7460"), ramp("old wood", "#100905", "#7e5e40"), ramp("bone", "#14120e", "#d8ceb4")],
    lights: [{ name: "torch", color: "#ff9a40", flicker: 0.55, use: "feature" }, { name: "brazier", color: "#ff8a38", flicker: 0.45, use: "feature" }],
  },
};
