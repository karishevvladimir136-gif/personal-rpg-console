"use client";

import type { CampaignSnapshot } from "@/lib/persistence/contracts";
import { revisedItemOf, revisionUndoPlan } from "@/lib/inventory/owner-moves";
import { useOwnerMoves } from "../registry/character-screen";
import { useCopy } from "../registry/primitives";
import { SurfaceCards, type CardSides, type ChangeUndo } from "./surface-cards";
import type { ChangeCardData, TurnCard } from "./turn-cards";

// MERGE_PLAY_2B amendment 12: the cards at the picture's edge with the changes card's undo — where the record allows it: a
// thing's last revision (its record keeps what the revision replaced), taken back as an owner's correction (the same save
// the inventory's own moves send). Everything else on the card has no undo.
export function EdgeCards({ cards, accent, sides, onClose, data, worldMinutes }: { cards: readonly TurnCard[]; accent?: string | null; sides?: CardSides; onClose?: () => void;
  data: CampaignSnapshot; worldMinutes: number }) {
  const c = useCopy();
  const moves = useOwnerMoves(data, false);
  const undoOf = (card: ChangeCardData): ChangeUndo | null => {
    if (!card.revision) return null;
    const item = revisedItemOf(data.items, card.text);
    if (!item) return null;
    return { label: c(`Вернуть «${item.name}» как было`, `Put ${item.name} back as it was`), busy: moves.busy,
      run: () => { void moves.run(revisionUndoPlan(item, { language: data.campaign.language, at: worldMinutes, newId: () => crypto.randomUUID() })); } };
  };
  return <SurfaceCards cards={cards} accent={accent} sides={sides} onClose={onClose} undoOf={undoOf} />;
}
