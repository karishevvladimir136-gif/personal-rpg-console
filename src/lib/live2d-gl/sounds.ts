// ENGINE_2D_2 Part 5: what a scene sounds like — the renderer's invention per place
// kind, like its theme: one ambient bed (a seamless loop) and two spot sounds a
// hotspot plays when pointed at. The clips are the fixture's library
// (public/preview/live2d/sounds, generated: NOTICE there); a campaign's own would sit
// with its media. Each clip's gain evens out the generated levels (measured with
// ffmpeg's volumedetect: a bed to a mean of −34 dB, a spot to a peak of −6 dB). Pure.
import type { PlaceKind, EngineSceneState } from "../live2d/engine/scene-state.ts";
import type { SceneWeather } from "../live2d/contracts.ts";

export type SoundClip = { url: string; gain: number };
export type PlaceSounds = { bed: SoundClip; spots: [SoundClip, SoundClip] };
const clip = (file: string, gain: number): SoundClip => ({ url: `/preview/live2d/sounds/${file}`, gain });
export const PLACE_SOUNDS: Partial<Record<PlaceKind, PlaceSounds>> = {
  mine: { bed: clip("mine-bed.mp3", 0.82), spots: [clip("mine-spot-1.mp3", 3.13), clip("mine-spot-2.mp3", 1.45)] },
  village: { bed: clip("village-bed.mp3", 1.3), spots: [clip("village-spot-1.mp3", 0.72), clip("village-spot-2.mp3", 3.76)] },
  road: { bed: clip("road-bed.mp3", 2.29), spots: [clip("road-spot-1.mp3", 0.72), clip("road-spot-2.mp3", 4)] },
  inn: { bed: clip("inn-bed.mp3", 1.88), spots: [clip("inn-spot-1.mp3", 0.93), clip("inn-spot-2.mp3", 0.58)] },
  hall: { bed: clip("hall-bed.mp3", 1.38), spots: [clip("hall-spot-1.mp3", 0.58), clip("hall-spot-2.mp3", 1.88)] },
};
/** The bed's volume by the records' weather: rain louder (and a rain hiss of its own, drawn from noise, no file). */
export const WEATHER_VOLUME: Record<SceneWeather | "none", number> = { none: 0.6, clear: 0.6, overcast: 0.66, fog: 0.52, snow: 0.48, rain: 0.9 };
/** The plan for a scene: its bed and spots, the bed's volume, whether rain is heard (muffled when the place is inside). */
export function soundPlan(state: Pick<EngineSceneState, "placeKind" | "weather">, inside: boolean) {
  const sounds = state.placeKind ? PLACE_SOUNDS[state.placeKind] ?? null : null;
  const weather = state.weather ?? "none";
  return { sounds, volume: WEATHER_VOLUME[weather], rain: weather === "rain" ? (inside ? 0.05 : 0.12) : 0, rainMuffled: inside };
}
