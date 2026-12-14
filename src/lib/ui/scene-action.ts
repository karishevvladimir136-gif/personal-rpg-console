/** Inserting a noun is a local edit. Preserve both sides, including the player's punctuation. */
export function insertSceneWord(text: string, start: number, end: number, word: string, limit: number) {
  const noun = word.trim();
  if (!noun || start < 0 || end < start || end > text.length) return null;
  const left = text.slice(0, start), right = text.slice(end);
  const addition = (left && !/[\s([{«“—-]$/u.test(left) ? " " : "") + noun
    + (right && !/^[\s.,!?;:)\]}»”]/u.test(right) ? " " : "");
  const next = left + addition + right;
  return next.length > limit ? null : { text: next, caret: left.length + addition.length };
}

export type SceneEdit = {
  insert: (word: string) => boolean;
  roll: (id: string, line: string) => Promise<void>;
};
export type SceneName = { key: string; name: string; entityId?: string | null };

/** An ambiguous label cannot identify an object without the player choosing one. */
export function distinctSceneNames(rows: readonly SceneName[]): SceneName[] {
  const byName = new Map<string, SceneName | null>();
  for (const row of rows) {
    const label = row.name.trim().toLowerCase();
    if (!label) continue;
    const seen = byName.get(label);
    byName.set(label, seen !== undefined && seen?.key !== row.key ? null : row);
  }
  return [...byName.values()].filter((row): row is SceneName => !!row);
}
