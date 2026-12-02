// TWO_HANDS_1 Part 1 item 2: a click is a sentence. A thing on the surface (a hotspot of the scene, a mark of the map, a
// way out) and a verb the player picks from the small action row become the words that enter the same turn as typed
// text — in the campaign's language. Nothing else is special about a mouse turn: the DM receives the sentence.
// Pure; no records are read or written here. The «go» and the hotspot's own verb keep the state's legal intent word for
// word (bridge.ts acceptIntent), so a click that needs no choice writes exactly what it wrote before.
import type { EngineLanguage } from "./battle-state.ts";
import type { EngineState } from "./bridge.ts";

export type Verb = "look" | "take" | "use" | "talk" | "go";
export const VERBS: readonly Verb[] = ["look", "take", "use", "talk", "go"];

/** What the surface knows of a clicked thing: its kind (a scene hotspot's kind, a map mark, a way out of a town map), its
 * name as the player reads it, and — for a feature — the sheet's shape word (a door can be gone through). `intent`: the
 * state's own legal words for it (the hotspot's, the mark's), kept for the verb they already say. */
export type SurfaceThing = {
  kind: "person" | "exit" | "object" | "feature" | "lead" | "mark" | "way";
  label: string;
  shape?: string | null;
  intent?: string | null;
};

/** The shapes a person walks through or up (the sheet's FEATURE_SHAPES words). */
const PASSABLE = new Set(["door", "gate", "arch", "stairs", "bridge", "ford"]);

/** The verbs that fit a thing's kind, in the row's order (look · take · use · talk · go). */
export function verbsFor(thing: SurfaceThing): Verb[] {
  switch (thing.kind) {
    case "person": return ["look", "talk", "go"];
    case "object": return ["look", "take", "use"];
    case "feature": return PASSABLE.has(thing.shape ?? "") ? ["look", "use", "go"] : ["look", "use"];
    case "exit": return ["look", "go"];
    case "lead": return ["look", "talk"];
    case "mark": case "way": return ["go"];
  }
}

/** The verb a plain click means, when the thing offers only one (a map mark): the row is skipped, the sentence written. */
export const onlyVerb = (thing: SurfaceThing): Verb | null => { const verbs = verbsFor(thing); return verbs.length === 1 ? verbs[0] : null; };

/** The row's words for each verb (the owner may change them; the report lists them). */
export const VERB_WORDS: Record<EngineLanguage, Record<Verb, string>> = {
  en: { look: "look", take: "take", use: "use", talk: "talk", go: "go" },
  ru: { look: "осмотреть", take: "взять", use: "использовать", talk: "поговорить", go: "идти" },
};

const capital = (text: string) => (text ? text[0].toLocaleUpperCase() + text.slice(1) : text);
const clean = (text: string) => text.replace(/\s+/g, " ").trim().replace(/[.!?…:;,]+$/u, "");

/** The sentence for a thing and a verb. `half`: the sentence waits for the player's own words (talk: «I talk to the
 * hostess: »); the others are whole and can be sent as they are. Russian avoids declining a name it cannot decline:
 * «Беру: фонарь.»; talk is direct address («Хозяйка, — говорю я. — »), which keeps the name as written. */
export function intentSentence(thing: SurfaceThing, verb: Verb, language: EngineLanguage): { text: string; half: boolean } {
  const label = clean(thing.label);
  const ru = language === "ru";
  // The state's own words for the verb they already say (a hotspot's «I examine…», «I approach…», a mark's «We go to…»).
  const own = thing.intent?.trim() || null;
  switch (verb) {
    case "look":
      if (own && (thing.kind === "object" || thing.kind === "feature" || thing.kind === "lead")) return { text: own, half: false };
      return { text: ru ? `Осматриваю: ${label}.` : `I look at ${label}.`, half: false };
    case "take": return { text: ru ? `Беру: ${label}.` : `I take ${label}.`, half: false };
    case "use": return { text: ru ? `Использую: ${label}.` : `I use ${label}.`, half: false };
    case "talk":
      return { text: ru ? `${capital(label)}, — говорю я. — ` : `I talk to ${label}: `, half: true };
    case "go":
      if (own && (thing.kind === "mark" || thing.kind === "way" || thing.kind === "exit" || thing.kind === "person")) return { text: own, half: false };
      if (thing.kind === "mark" || thing.kind === "way") return { text: ru ? `Идём в ${label}.` : `We go to ${label}.`, half: false };
      return { text: ru ? `Иду: ${label}.` : `I go to ${label}.`, half: false };
  }
}

/** The thing a state's legal intent belongs to: a scene's hotspot (with its feature's shape) or way out, a map's mark or
 * way out of a town. A battle cell is not a thing: its intent is the move itself (null). */
export function thingOfIntent(state: EngineState, text: string): SurfaceThing | null {
  if (state.kind === "scene") {
    const hotspot = state.hotspots.find((row) => row.intent === text);
    if (hotspot) return { kind: hotspot.kind, label: hotspot.label, shape: state.features.find((row) => row.key === hotspot.key)?.shape ?? null, intent: hotspot.intent };
    const exit = state.exits.find((row) => row.intent === text);
    return exit ? { kind: "exit", label: exit.name, intent: exit.intent } : null;
  }
  if (state.kind === "region") {
    const mark = state.marks.find((row) => row.intent === text);
    return mark ? { kind: mark.way ? "way" : "mark", label: mark.name, intent: mark.intent } : null;
  }
  return null;
}
