// Private, read-only views. A cue ranks a person's own records. It cannot establish
// presence, give someone a memory, change a belief or make an episode public.
import { sameTimeline } from "../../memory/timeline.ts";
import type { CharacterEpisode, CharacterModel } from "../character-model.ts";
import type { TurnInput } from "../contracts.ts";
import type { RuntimeSource } from "../server-contracts.ts";
import { companyOn, isPlayerCharacter } from "./company.ts";
import { nameLookup } from "./diet/presence.ts";
import { estimateTokens } from "./tokens.ts";

const normalize = (text: string) => text.normalize("NFC").toLowerCase().replace(/ё/g, "е");
const words = (text: string) => normalize(text).match(/[\p{L}\p{N}]+/gu) ?? [];
const common = new Set(("with from their about that this what when your have where they them some into then will does would could tell again " +
  "спрашиваю говорю когда тебе меня тебя этого этом почему откуда помнишь который которая чтобы").split(" "));

// Lexical ranking, deliberately conservative. A stem can retrieve a memory, never resolve a person or item ID.
function terms(text: string) {
  return new Set(words(text).filter((word) => word.length >= 4 && !common.has(word)).map((word) => {
    const stem = word.replace(/(ами|ями|ого|ему|ому|его|ая|яя|ой|ую|ый|ий|ей|ом|ем|ах|ях|ам|ям|ою|ья|ые|ых|ие|а|е|и|ы|у|ю|я|s)$/u, "");
    return stem.length >= 4 ? stem : word;
  }));
}

export function episodeAccess(episode: CharacterEpisode) {
  return episode.origins ? [...new Set(episode.origins.map((row) => row.via ?? "unspecified"))] : episode.via ?? "unspecified";
}

export function personalMatch(model: CharacterModel, input: string, name = "") {
  const query = terms(input);
  for (const word of terms(name)) query.delete(word);
  const overlap = (text: string) => [...terms(text)].filter((word) => query.has(word)).length;
  const literal = " " + words(input).join(" ") + " ";
  let episode: CharacterEpisode | undefined, belief: CharacterModel["beliefs"][number] | undefined;
  let episodeScore = 0, beliefScore = 0;
  for (const e of model.episodes) {
    const cue = e.cue && words(e.cue).join(" ");
    const boost = cue && literal.includes(" " + cue + " ") ? 12 : cue ? 4 * overlap(cue) : 0;
    const score = boost + Math.min(6, overlap(e.meaning));
    // Newer matching evidence wins a tie. An old password is still an episode, not a current instruction.
    if (score > 0 && score >= episodeScore) { episodeScore = score; episode = e; }
  }
  for (const b of model.beliefs) {
    const score = overlap(b.text);
    if (score > 0 && score >= beliefScore) { beliefScore = score; belief = b; }
  }
  return { episode, belief, score: episodeScore + beliefScore };
}

function scenePeople(source: RuntimeSource) {
  const config = source.runtime.configuration;
  const company = companyOn(source.dmOptions);
  return source.snapshot.entities.filter((row) => row.campaign_id === source.snapshot.campaign.id &&
    (row.kind === "npc" || row.kind === "companion") && config?.presentEntityIds.includes(row.id) &&
    !isPlayerCharacter(row, config.controlledEntityIds, company));
}

/** A direct address selects a smaller private page. Ambiguous or group actions stay ensemble scenes. */
export function directSpeaker(source: RuntimeSource, input: TurnInput) {
  if (input.mode === "companion") return input.companionId;
  if (input.mode !== "game") return null;
  const text = normalize(input.input).trim().replace(/^[«“"—–-]\s*/u, "");
  const opening = text.match(/^([^,!?\n]{1,80})[,!?]/u)?.[1].trim();
  const request = text.match(/^(?:i ask|i tell|(?:я )?(?:спрашиваю(?: у)?|прошу|говорю))\s+([\p{L}-]+)/u);
  const asked = request?.[1];
  if (!opening && !asked) return null;
  const people = scenePeople(source);
  const selected = people.filter(({ name }) => {
    const first = normalize(name).split(/\s+/u)[0];
    if (opening === normalize(name) || opening === first) return true;
    if (!asked) return false;
    return nameLookup(asked)(first) || (/^[а-я]{2}[ая]$/u.test(first) &&
      asked.length === 3 && asked.startsWith(first.slice(0, 2)) && /[уеюиы]$/u.test(asked));
  });
  if (selected.length !== 1) return null;
  // "Marta, what did Ivo promise?" addresses Marta alone. "Marta, Ivo, ..." addresses both.
  const rest = text.slice(request?.[0].length ?? opening!.length).trim();
  if (/^(and|и)\s/u.test(rest) || /(?:then i (?:ask|tell)|затем (?:спрашиваю|говорю))/u.test(rest)) return null;
  const next = rest.match(/^,\s*([^,!?\n]{1,80})[,!?]/u)?.[1].trim();
  return next && people.some(({ name }) => normalize(name) === next || normalize(name).split(/\s+/u)[0] === next)
    ? null : selected[0].id;
}

// One salient action cue in the uncached turn tier. Keep intact quotes and provenance.
// No cue is a mandate to reminisce. A crowded or unfocused scene can have no reminder.
export function speakerCue(source: RuntimeSource, input: TurnInput, models: ReadonlyMap<string, CharacterModel>, ru: boolean) {
  if (input.mode !== "game" && input.mode !== "companion") return "";
  const focus = directSpeaker(source, input);
  const selected = scenePeople(source).flatMap((row) => {
    if (focus && focus !== row.id) return [];
    const model = models.get(row.id);
    if (!model) return [];
    const match = personalMatch(model, input.input, row.name);
    if (!match.score || (!focus && match.score < 2)) return [];
    return [{ row, ...match }];
  }).sort((a, b) => b.score - a.score);
  if (!selected.length || selected[0].score === selected[1]?.score) return "";
  const { row, episode, belief } = selected[0];
  const heading = ru
    ? "Личная память. Только этот персонаж знает свой опыт. Учитывай более поздние поправки. Если уместно, дай этому проявиться в поступке, без пересказа."
    : "Personal memory. Only this person has this perspective. Later corrections win. If it matters here, let it shape an action without a recap.";
  const detail = { who: row.name, id: row.id, ...(episode && { memory: episode.meaning, via: episodeAccess(episode) }),
    ...(belief && { belief: { text: belief.text, via: belief.via ?? "unspecified", confidence: belief.confidence } }) };
  const line = heading + "\n" + JSON.stringify(detail);
  if (estimateTokens(line) <= 400) return line;
  // The complete card is already in the dossier. Drop the optional second reminder rather than truncate a negation.
  const one = heading + "\n" + JSON.stringify({ ...detail, belief: undefined });
  return episode && estimateTokens(one) <= 400 ? one : "";
}

/** The scene transcript is the player's view. Only a committed discussion whose attendance is
 * recorded for everyone in this council can be replayed here. Keep both halves of an exchange. */
export function sharedCouncilHistory(source: RuntimeSource, input: TurnInput, budget: number) {
  if (!input.companionId) return [];
  const participants = new Set([input.companionId, ...input.listenerIds]);
  const rows: string[] = [];
  let used = 0;
  for (const turn of [...source.runtime.turns].reverse()) {
    if (turn.id === input.operationId || turn.campaign_id !== input.campaignId || turn.mode !== "companion" ||
        !sameTimeline(source.runtime.timeline, turn.timeline) ||
        turn.status !== "committed" || !turn.companionId || !turn.narration) continue;
    const heard = new Set([turn.companionId, ...(turn.listenerIds ?? [])]);
    if (![...participants].every((id) => heard.has(id))) continue;
    const speaker = source.snapshot.entities.find((row) => row.id === turn.companionId);
    if (!speaker) continue;
    const exchange = JSON.stringify({ to: speaker.name, player: turn.input, reply: turn.narration });
    used += estimateTokens(exchange) + 2;
    if (used > budget) break;
    rows.unshift(exchange);
  }
  return rows;
}
