// CHECK_TURN_1 Part 2: the die's pure parts — a d100 read as two d10s, the faces shown while a die tumbles, the timing.
// Client-safe and tested (tests/check-turn-1-dice.test.mjs).

/** The tumble: FIX_FROM_FLAGS_1 Part 3 (flag 9) — 1.5–2 s (was CHECK_TURN_1's 820 ms); the number changes every
 * TUMBLE_STEP_MS while it lasts. */
export const TUMBLE_MS = 1700;
export const TUMBLE_STEP_MS = 70;

export type RolledDie = { sides: number | null; value: number | null };
export type ShownDie = { sides: number | null; value: number | null; label: string };

/** A d100 is two d10s: the tens die (00–90) and the units die (0–9) — 100 reads «00» and «0», 7 reads «00» and «7». */
export function expandDice(dice: readonly RolledDie[]): ShownDie[] {
  return dice.flatMap((die): ShownDie[] => {
    if (die.sides !== 100) return [{ sides: die.sides, value: die.value, label: die.value === null ? "?" : String(die.value) }];
    if (die.value === null) return [{ sides: 100, value: null, label: "?" }, { sides: 10, value: null, label: "?" }];
    const rest = die.value % 100;
    const tens = Math.floor(rest / 10), units = rest % 10;
    return [{ sides: 100, value: tens * 10, label: `${tens}0` }, { sides: 10, value: units, label: String(units) }];
  });
}

const FACES = [7, 14, 3, 19, 11, 2, 16, 8, 20, 5, 12, 1, 17, 9, 13, 4, 18, 6, 10, 15];
/** The face a tumbling die shows at `step`: a fixed sequence inside its sides (never a random source, never the result). */
export function tumbleFace(sides: number | null, step: number, index = 0): number {
  const max = sides === 100 ? 10 : sides && sides > 0 ? sides : 20;
  return ((FACES[(step + index * 7) % FACES.length] - 1) % max) + 1;
}

/** «20 + 3 = 23»: the dice, the modifier, the total («7 = 7» with nothing to add; «2 − 1 = 1»). */
export function sumText(dice: readonly number[], modifier: number, total: number): string {
  const head = dice.map((value, index) => (index === 0 ? `${value}` : `+ ${value}`)).join(" ");
  return `${head}${modifier ? ` ${modifier > 0 ? "+" : "−"} ${Math.abs(modifier)}` : ""} = ${total}`;
}
