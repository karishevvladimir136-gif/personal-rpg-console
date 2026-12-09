// LOOT_1 Part 4 item 12: the «gained» card's thumb. The card's line is text («Gained: Undertow», «Получено: …») and no item
// id rides on the public turn, so the card's item is the snapshot's item the line names — the longest name it contains.
// Pure and client-safe (the play surface's edge cards read it; the picture is the item's own, as the inventory shows it).
export function gainedItemOf<T extends { id: string; name: string; quantity?: number }>(items: readonly T[], line: string): T | null {
  const text = line.toLocaleLowerCase();
  const named = items.filter((row) => row.name.trim().length >= 2 && (row.quantity ?? 1) > 0 && text.includes(row.name.trim().toLocaleLowerCase()));
  return [...named].sort((a, b) => b.name.length - a.name.length)[0] ?? null;
}
