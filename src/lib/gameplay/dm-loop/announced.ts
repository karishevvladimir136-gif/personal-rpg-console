// PLAY_4_FIXES_2 item 1 (docs/stages/PLAY_4_FIXES_2.md): a correction the DM announces out of game must change the record
// it names, or the DM is told it did not. PLAYTEST_MODEL_1, turn 1: «your sheet counts the studded leather twice and shows
// armour 26. Your real armour is 15, and I will use 15.» — the record then counted 14 for 38 turns and nobody said so.
// The armour class is the number a note names and the rules count (5e: `deriveSheet5e`); the last committed game turn's
// out-of-game notes are read against the record at the start of the next turn, and a number that did not stand is one
// line in the DM's current state. Pure.
import type { Entity, Item } from "../../persistence/contracts.ts";
import type { PublicTurn } from "../contracts.ts";
import { deriveSheet5e } from "../../live2d/battle/rules-5e.ts";

const AC_CLAIM = /(?:^|[^\p{L}])(?:ac|armou?r(?:\s+class)?|кд|класс\p{L}*\s+доспех\p{L}*)\s*(?:is|of|to|at|=|:|—|–|-|будет|теперь|равен|now)?\s*(?:now\s+|is\s+)?(\d{1,2})(?!\d)/giu;

/** The armour class an out-of-game note announces: the last number it names for AC («shows armour 26. Your real armour is
 * 15» → 15); null when it names none. */
export function announcedArmourClass(note: string): number | null {
  let last: number | null = null;
  for (const match of note.matchAll(AC_CLAIM)) { const value = Number(match[1]); if (value >= 1 && value <= 40) last = value; }
  return last;
}

/** The person a note is about: a party member it names (the longest name first), else the hero. */
function personOf(note: string, party: readonly Entity[]): Entity | null {
  const lower = note.toLocaleLowerCase();
  const named = [...party].sort((a, b) => b.name.length - a.name.length)
    .find((row) => row.kind !== "player" && row.name.split(/\s+/u).some((part) => part.length > 2 && lower.includes(part.toLocaleLowerCase())));
  return named ?? party.find((row) => row.kind === "player") ?? null;
}

/** The lines the DM is told: each AC its last turn's out-of-game notes announced that the record does not count. */
export function unmetAnnouncements(input: { turns: readonly PublicTurn[]; operationId: string; entities: readonly Entity[]; items: readonly Item[]; campaignId: string;
  fifth: boolean; language: unknown }): string[] {
  if (!input.fifth) return [];
  const last = input.turns.filter((turn) => turn.status === "committed" && turn.mode === "game" && turn.id !== input.operationId).at(-1);
  const party = input.entities.filter((row) => row.campaign_id === input.campaignId && (row.kind === "player" || row.kind === "companion"));
  const lines: string[] = [];
  for (const note of last?.outOfGame ?? []) {
    const wanted = announcedArmourClass(note);
    const person = wanted === null ? null : personOf(note, party);
    if (wanted === null || !person) continue;
    const ac = deriveSheet5e({ entity: person, items: input.items, language: input.language }).ac;
    if (!ac || ac.value === wanted) continue;
    lines.push(`Your out-of-game note last turn told the player ${person.name}'s AC is ${wanted}; the record counts ${ac.value} (${ac.text}) and the party panel shows ${ac.value}. `
      + `Make the record match (the worn armour or its bonus, a fighting style on the sheet), or tell the player out of game that it stays ${ac.value}.`);
  }
  return lines;
}
