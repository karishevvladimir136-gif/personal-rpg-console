// LEVELING_1 Part 2: what the play screen reads of the level — the newest saved turn's projection (the bar and the
// card), and whether the card's «Level up» turn is on its way. Pure and client-safe.
import type { PublicTurn } from "../gameplay/contracts.ts";
import { parseLevelUpLine, type PublicLeveling } from "./public.ts";

type TurnLike = Pick<PublicTurn, "id" | "status" | "input" | "created_at"> & { leveling?: PublicLeveling | null };

const settled = (status: string) => status === "committed" || status === "failed" || status === "cancelled";

/** The bar and the card as the newest saved turn left them, and «taking» while the card's turn is on its way. */
export function levelingOf<T extends TurnLike>(turns: readonly T[]): { leveling: PublicLeveling; turnId: string; taking: boolean } | null {
  const ordered = turns.map((turn, index) => ({ turn, index }))
    .sort((a, b) => (Date.parse(a.turn.created_at) || 0) - (Date.parse(b.turn.created_at) || 0) || a.index - b.index)
    .map((row) => row.turn);
  let at = -1;
  for (let index = ordered.length - 1; index >= 0; index -= 1) {
    const turn = ordered[index];
    if (turn.status === "committed" && turn.leveling && turn.leveling.v === 1) { at = index; break; }
  }
  if (at < 0) return null;
  const leveling = ordered[at].leveling!;
  const card = leveling.card;
  const taking = !!card && ordered.slice(at + 1).some((turn) => !settled(turn.status) && parseLevelUpLine(turn.input)?.level === card.level);
  return { leveling, turnId: ordered[at].id, taking };
}

/** The bar's fill from the earned level's floor to the next level (full at the cap). */
export function barRatio(leveling: Pick<PublicLeveling, "xp" | "floor" | "next">): number {
  if (leveling.next === null) return 1;
  const span = leveling.next - leveling.floor;
  return span > 0 ? Math.max(0, Math.min(1, (leveling.xp - leveling.floor) / span)) : 1;
}
