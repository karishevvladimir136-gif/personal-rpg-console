// ENGINE_2D_1 Part 1 item 4: the renderer's invention per place kind — which
// procedural material each part of a place is drawn with, the palette its pixels
// are snapped to, and the light sources typical of the kind. None of it is a
// record: the records say what a place is (placeKind), the theme says how such a
// place looks. Extends ENGINE_2D_0's battle THEMES (ford, lair, winter).
import { THEMES as BATTLE_THEMES, type EngineTheme } from "../live2d/engine/battle-state.ts";
import type { PlaceKind } from "../live2d/engine/scene-state.ts";
import { MORE_SCENE_THEMES } from "./scene-kinds.ts";

/** How the procedural scene (variant b) composes the place: walls on three sides under a roof (inside) or under the sky
 * (a court), a rock face or house fronts at the back under a sky (a yard, a street), or open land to the horizon (a
 * road). Weather is drawn everywhere but inside. */
export type SceneLayout = "inside" | "court" | "yard" | "street" | "open";
/** A light source typical of the kind: its colour, how much it flickers (0 steady … 1 wild), and where the renderer
 * uses it — on a feature the records mark lit or burning (`feature`), or as unlabelled ambient light (`ambient`:
 * windows at dusk and night, a fill inside). */
export type ThemeLight = { name: string; color: string; flicker: number; use: "feature" | "ambient" };
/** A ramp of the palette: eight shades from near-black to its lightest. */
export type Ramp = { name: string; dark: string; light: string };
/** ENGINE_2D_2: how the kind draws a feature whose shape is a tower — a timber headframe with its wheel (a mine), or stone. */
export type TowerStyle = "headframe" | "stone";
export type PlaceTheme = EngineTheme & { layout: SceneLayout; ramps: Ramp[]; lights: ThemeLight[]; tower: TowerStyle };

export const SCENE_THEMES: Record<PlaceKind, PlaceTheme> = {
  mine: {
    tower: "headframe",
    ground: "earth", cover: "wood", difficult: "stone", wall: "stone", elevation: "stone", layout: "yard",
    ramps: [
      { name: "rock", dark: "#0e0d0c", light: "#aaa39a" }, { name: "spoil earth", dark: "#140c06", light: "#b08656" },
      { name: "pit timber", dark: "#160d06", light: "#c0905a" }, { name: "lamp", dark: "#241502", light: "#ffeaa8" },
      { name: "ore rust", dark: "#170703", light: "#c96c3c" }, { name: "sky", dark: "#080a14", light: "#a3b2de" },
    ],
    lights: [{ name: "miner's lamp", color: "#ffe39a", flicker: 0.15, use: "feature" }, { name: "pitch torch", color: "#ff9a40", flicker: 0.55, use: "feature" }],
  },
  village: {
    tower: "stone",
    ground: "earth", cover: "wood", difficult: "stone", wall: "wood", elevation: "stone", layout: "street",
    ramps: [
      { name: "thatch", dark: "#1a1405", light: "#e2c274" }, { name: "timber", dark: "#150c06", light: "#ac7648" },
      { name: "cobble", dark: "#111111", light: "#bab4a8" }, { name: "grass", dark: "#07100a", light: "#93b46c" },
      { name: "window", dark: "#2a1200", light: "#ffdc8e" }, { name: "sky", dark: "#070a16", light: "#acc6ea" },
    ],
    lights: [{ name: "lantern", color: "#ffc870", flicker: 0.2, use: "feature" }, { name: "window glow", color: "#ffbe62", flicker: 0.05, use: "ambient" }],
  },
  road: {
    tower: "stone",
    ground: "earth", cover: "stone", difficult: "water", wall: "stone", elevation: "stone", layout: "open",
    ramps: [
      { name: "heather", dark: "#120a12", light: "#b47ea2" }, { name: "moor earth", dark: "#120d07", light: "#a88c60" },
      { name: "moor grass", dark: "#0a0f07", light: "#97a86c" }, { name: "stone", dark: "#101113", light: "#b0b4b6" },
      { name: "sky", dark: "#070a14", light: "#b8cbe8" }, { name: "road dust", dark: "#17110a", light: "#d0b88c" },
    ],
    lights: [{ name: "wayside lantern", color: "#ffd488", flicker: 0.25, use: "feature" }],
  },
  inn: {
    tower: "stone",
    ground: "wood", cover: "wood", difficult: "wood", wall: "wood", elevation: "stone", layout: "inside",
    ramps: [
      { name: "oak", dark: "#1a0f08", light: "#cc8c50" }, { name: "plaster", dark: "#15120f", light: "#dccfb2" },
      { name: "hearth", dark: "#2c0b04", light: "#ffd47c" }, { name: "cloth", dark: "#1c0606", light: "#c95a4a" },
      { name: "iron", dark: "#0c0d10", light: "#9ca2aa" }, { name: "river night", dark: "#06080f", light: "#7088ba" },
    ],
    lights: [{ name: "hearth", color: "#ffa24a", flicker: 0.5, use: "feature" }, { name: "lamp fill", color: "#ffc27a", flicker: 0.08, use: "ambient" }],
  },
  hall: {
    tower: "stone",
    ground: "stone", cover: "wood", difficult: "stone", wall: "stone", elevation: "stone", layout: "court",
    ramps: [
      { name: "ashlar", dark: "#0e0f13", light: "#bcbfc8" }, { name: "dark oak", dark: "#140b06", light: "#a6724a" },
      { name: "brazier", dark: "#2a0a03", light: "#ffc660" }, { name: "gilt", dark: "#1a1204", light: "#f2d16c" },
      { name: "crimson", dark: "#1a0408", light: "#b8404c" }, { name: "slate night", dark: "#0a0c12", light: "#7e92b4" },
    ],
    lights: [{ name: "brazier", color: "#ff9440", flicker: 0.6, use: "feature" }, { name: "candle fill", color: "#ffd890", flicker: 0.1, use: "ambient" }],
  },
  other: {
    tower: "stone",
    ground: "earth", cover: "wood", difficult: "stone", wall: "stone", elevation: "stone", layout: "yard",
    ramps: [
      { name: "stone", dark: "#0f0f10", light: "#b4b0a8" }, { name: "wood", dark: "#160d06", light: "#b07c4c" },
      { name: "earth", dark: "#130d07", light: "#a88a5c" }, { name: "grass", dark: "#081008", light: "#8fae6a" },
      { name: "flame", dark: "#2a0b03", light: "#ffcf72" }, { name: "sky", dark: "#070a14", light: "#adc2e6" },
    ],
    lights: [{ name: "lantern", color: "#ffc870", flicker: 0.2, use: "feature" }],
  },
  // ENGINE_2D_3A: the kinds added after the five (scene-kinds.ts).
  ...MORE_SCENE_THEMES,
};

/** ENGINE_2D_0's battle themes, extended with the five Greywater kinds (and `other`). */
export const THEMES = { ...BATTLE_THEMES, ...SCENE_THEMES } as const satisfies Record<string, EngineTheme>;
export const themeOf = (kind: PlaceKind | null): PlaceTheme => SCENE_THEMES[kind ?? "other"];

export const SHADES = 8;
const hex = (value: string): [number, number, number] => [1, 3, 5].map((at) => parseInt(value.slice(at, at + 2), 16)) as [number, number, number];
/** The theme's palette: each ramp's eight shades, dark to light, eased so the darks keep their hue (6 × 8 = 48 colours). */
export function paletteOf(theme: Pick<PlaceTheme, "ramps">): [number, number, number][] {
  const out: [number, number, number][] = [];
  for (const ramp of theme.ramps) {
    const a = hex(ramp.dark), b = hex(ramp.light);
    for (let i = 0; i < SHADES; i++) {
      const t = Math.pow(i / (SHADES - 1), 0.9);
      out.push([0, 1, 2].map((c) => Math.round(a[c] + (b[c] - a[c]) * t)) as [number, number, number]);
    }
  }
  return out;
}

/** The palette as a lookup texture: for every colour (32 levels a channel) the nearest palette colour, so the shader
 * snaps a pixel with one fetch. Laid out 1024 × 32: x = r + 32·b, y = g. Distance weighted for the eye. */
export const LUT_LEVELS = 32;
export function paletteLut(palette: readonly [number, number, number][]): Uint8Array {
  const n = LUT_LEVELS, data = new Uint8Array(n * n * n * 4);
  for (let g = 0; g < n; g++) for (let b = 0; b < n; b++) for (let r = 0; r < n; r++) {
    const c = [r, g, b].map((v) => (v * 255) / (n - 1));
    let best = 0, bestD = Infinity;
    palette.forEach((p, i) => {
      const dr = c[0] - p[0], dg = c[1] - p[1], db = c[2] - p[2];
      const d = 2 * dr * dr + 4 * dg * dg + 3 * db * db;
      if (d < bestD) { bestD = d; best = i; }
    });
    const at = (g * n * n + b * n + r) * 4;
    data.set([...palette[best], 255], at);
  }
  return data;
}

/** ENGINE_2D_1 Part 3: the palettes of the two map scales (the renderer's invention, like the place themes). */
export const MAP_THEMES: Record<"region" | "town", Pick<PlaceTheme, "ramps">> = {
  region: { ramps: [
    { name: "heather", dark: "#140b14", light: "#bc86ac" }, { name: "grass", dark: "#0b120a", light: "#a2c274" },
    { name: "earth", dark: "#140e08", light: "#c8a46c" }, { name: "water", dark: "#060c16", light: "#90c4e2" },
    { name: "stone", dark: "#101114", light: "#c6c8ca" }, { name: "fog", dark: "#1a1712", light: "#f0e8d2" },
  ] },
  town: { ramps: [
    { name: "red roofs", dark: "#1c0806", light: "#d2724e" }, { name: "slate", dark: "#0c0e12", light: "#909eb2" },
    { name: "thatch", dark: "#1a1405", light: "#e4c476" }, { name: "cobble", dark: "#111111", light: "#c4beb2" },
    { name: "grass", dark: "#081008", light: "#a0be72" }, { name: "water", dark: "#060c16", light: "#8cc0de" },
  ] },
};
