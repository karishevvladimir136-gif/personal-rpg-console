// A small model's JSON answer (the opening's hour, the journal's first page): the first JSON object in its text. Pure, so the
// pure modules that read such an answer (src/lib/adventures/journal-seed.ts) and the tests use the same reading.

/** The first JSON object of a model's answer; null when there is none. */
export function firstJsonObject(text: string): Record<string, unknown> | null {
  const start = text.indexOf("{"), end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    const value = JSON.parse(text.slice(start, end + 1));
    return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
  } catch { return null; }
}
