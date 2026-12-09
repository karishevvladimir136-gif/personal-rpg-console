// PLAY_4_FIXES_2 item 3: a journal list is never cut silently. The first entries show; the rest fold under a «+N» marker
// the player can open (PLAYTEST_MODEL_1: «The list seems capped at ten, so new leads like the crew board and the
// warehouse never appeared»). Pure.
export type Folded<T> = { shown: T[]; folded: T[]; marker: string | null };
export function foldList<T>(entries: readonly T[], shown: number, language: unknown): Folded<T> {
  const head = entries.slice(0, Math.max(0, shown)), rest = entries.slice(Math.max(0, shown));
  return { shown: head, folded: rest, marker: rest.length ? (language === "ru" ? `ещё +${rest.length}` : `+${rest.length} more`) : null };
}
