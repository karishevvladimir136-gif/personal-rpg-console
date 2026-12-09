// MERGE_ROUND_2 decision 1 (the owner, 12-08 13:00: «adopt (e)»). The lean layer — MERGE_ROUND_1's variant (e), about sixty
// words of our own (scripts/eval/fixtures/merge-round-1-variant-e.txt, byte for byte in English) — is layer 1's text in
// place of the register block and the voice layer: the voice prose, its reminder, the voice examples, the speech profiles
// and the dialect line all stay out. And speech is dropped from the Character Model (b′'s finding: the fragments live in
// the profile's speech text). The owner's «literary» switch still turns the register (the owner's own option, MERGE_PLAY_2B
// amendment 14): with it on, the literary register stands where the lean layer would. The layer before this decision
// stays reachable only through the language measurement's `promptVariant.legacyVoiceLayer` (never set by the database).
import type { RuntimeSource } from "../server-contracts.ts";
import { narrationRegister } from "./narration-register.ts";
import { parseDmOptions } from "./options.ts";

export const LEAN_LAYER_EN = "Write in plain, clear English that anyone can follow on the first read. Use no metaphors, no idioms and no flourishes. Say directly what the hero sees, hears and does. Keep the sentences short. When people speak, they speak in whole sentences, with a subject and a verb. Numbers go on the card, never in the prose.";

export const LEAN_LAYER_RU = "Пиши простым, ясным русским языком, понятным любому с первого прочтения. Без метафор, без идиом и без украшений. Прямо говори, что герой видит, слышит и делает. Предложения короткие. Когда люди говорят, они говорят целыми предложениями, с подлежащим и сказуемым. Числа — на карточке, никогда в прозе.";

/** The lean layer in the instructions' language: the Russian text for Russian instructions; otherwise the English text
 * naming the campaign's language (an English campaign reads the measured words exactly). */
export function leanLayer(language: "Russian" | "English", ru: boolean): string {
  if (ru) return LEAN_LAYER_RU;
  return language === "English" ? LEAN_LAYER_EN : LEAN_LAYER_EN.replace("plain, clear English", `plain, clear ${language}`);
}

/** The measurement's way back to the layer as it was before decision 1 (the register block, the voice layer, the speech
 * profiles, speech in the Character Models). Never set by the database. */
export function legacyVoiceLayer(source: Pick<RuntimeSource, "promptVariant">): boolean {
  return !!source.promptVariant?.legacyVoiceLayer;
}

/** Speech is out of the Character Models — always, unless the measurement asks for the older layer (or sets the switch). */
export function characterSpeechOff(source: Pick<RuntimeSource, "promptVariant">): boolean {
  return source.promptVariant?.characterSpeechOff ?? !legacyVoiceLayer(source);
}

/** What stands in layer 1 in place of the register and voice blocks: a measurement's instruction when it gives one; the
 * lean layer by default (the literary register when the owner's switch says «literary»); "" on the older layer (the
 * register and voice blocks then come as before). */
export function registerAndVoiceText(source: Pick<RuntimeSource, "promptVariant" | "dmOptions">, language: "Russian" | "English", ru: boolean): string {
  const given = source.promptVariant?.registerAndVoice?.trim();
  if (given) return given;
  if (legacyVoiceLayer(source)) return "";
  return parseDmOptions(source.dmOptions).narration === "literary" ? narrationRegister("literary", ru) : leanLayer(language, ru);
}
