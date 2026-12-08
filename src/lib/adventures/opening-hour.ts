// WIZARD_POLISH_1 item 5: the opening's hour. The word table (`readOpeningHour`, wizard-text.ts) reads it from the
// opening's own words in EN and RU; only when no word names a time of day is a small model asked (one Haiku call, about
// $0.0003) — never to overrule a word. The owner confirms or changes the hour on the opening's hour line before «Play».
import { readOpeningHour, startTimeChoices } from "./wizard-text.ts";

type Lang = "en" | "ru";
export type HourReading =
  | { source: "words"; minutes: number; cue: string }
  | { source: "model"; minutes: number; cue: string }
  | { source: "none"; minutes: null; cue: null };

/** The word table's reading of an opening (its narration and situation). */
export function hourFromWords(text: string): HourReading {
  const read = readOpeningHour(text);
  return read ? { source: "words", minutes: read.minutes, cue: read.cue } : { source: "none", minutes: null, cue: null };
}

/** The request for the model pass: the opening's text, an hour or «none». */
export function openingHourRequest(text: string): { system: string; user: string; maxTokens: number } {
  return {
    system: "You read the opening scene of a role-playing game and say at what hour of the day it takes place, judging by what the scene shows (light, activity, meals, work, streets). Answer with one JSON object only: {\"hour\": an integer 0-23, \"why\": \"at most six words quoted or paraphrased from the scene\"}, or {\"hour\": null, \"why\": \"\"} when the scene gives no sign of the time of day.",
    user: `OPENING SCENE:\n${text.slice(0, 8000)}`,
    maxTokens: 120,
  };
}

/** The model's answer as a reading: whole hours 0–23, the reason kept short; anything else is no reading. */
export function parseOpeningHour(value: Record<string, unknown> | null): HourReading {
  const hour = value?.hour;
  if (typeof hour !== "number" || !Number.isInteger(hour) || hour < 0 || hour > 23) return { source: "none", minutes: null, cue: null };
  const why = typeof value?.why === "string" ? value.why.trim().slice(0, 80) : "";
  return { source: "model", minutes: hour * 60, cue: why };
}

/** The hour line's words: «Evening · 19:00 — read from “lamps come on”». */
export function hourLine(reading: HourReading, chosen: number | null, language: Lang): string {
  const ru = language === "ru";
  if (chosen === null) return ru ? "Час сцены не назван в тексте — выбери его." : "The text names no hour — pick one.";
  const named = startTimeChoices(language).find((row) => row.minutes === chosen)?.label
    ?? `${ru ? "Как в тексте" : "As written"} · ${Math.floor(chosen / 60)}:${String(chosen % 60).padStart(2, "0")}`;
  if (reading.minutes !== chosen) return ru ? `${named} — выбрано тобой` : `${named} — your choice`;
  if (reading.source === "words") return ru ? `${named} — прочитано из слов «${reading.cue}»` : `${named} — read from “${reading.cue}”`;
  if (reading.source === "model") return ru ? `${named} — так понял ведущий-помощник${reading.cue ? ` («${reading.cue}»)` : ""}` : `${named} — the helper model's reading${reading.cue ? ` (“${reading.cue}”)` : ""}`;
  return named;
}
