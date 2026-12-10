// DM_PROMPT_DIET_1 Part D (P2, canon by pages): the canon reaches the page as a digest of 1–2k tokens — each canon
// document's title, its first sentence and the names of its pages (its «## » sections) — and the rest through `recall`,
// which reads the pages by words (as the world sheet's pages are read through `world_page`).
type Document = { title: string; body: string };
import { estimateTokens } from "../tokens.ts";

export const CANON_DIGEST_TOKENS = 1500;
export const CANON_DIGEST_HEADER = "Canon by pages (established facts of this world; this is the digest — `recall` with a few words reads the pages):";
const clip = (text: string, max: number) => (text.length <= max ? text : `${text.slice(0, max - 1).trimEnd()}…`);

export type CanonPage = { document: string; page: string; text: string };
/** A canon document's pages: its «## » sections; a document without them, its paragraphs in runs of ≈ 1,200 characters. */
export function canonPages(doc: Pick<Document, "title" | "body">): CanonPage[] {
  const body = doc.body.replace(/\r/g, "");
  const parts = body.split(/\n(?=## )/u);
  if (parts.length > 1) return parts.map((part, index) => {
    const head = part.startsWith("## ") ? part.slice(3, part.indexOf("\n") < 0 ? undefined : part.indexOf("\n")).trim() : index === 0 ? "opening" : `page ${index + 1}`;
    return { document: doc.title, page: head, text: part.trim() };
  }).filter((page) => page.text);
  const pages: CanonPage[] = [];
  let run = "";
  for (const paragraph of body.split(/\n+/u)) {
    if (run && run.length + paragraph.length > 1200) { pages.push({ document: doc.title, page: `page ${pages.length + 1}`, text: run.trim() }); run = ""; }
    run += `${paragraph}\n`;
  }
  if (run.trim()) pages.push({ document: doc.title, page: `page ${pages.length + 1}`, text: run.trim() });
  return pages;
}

/** The digest: per document its title, first sentence and page names, inside the token budget. */
export function canonDigest(docs: Pick<Document, "title" | "body">[], budget = CANON_DIGEST_TOKENS): { text: string; dropped: string[] } {
  if (!docs.length) return { text: "", dropped: [] };
  const lines: string[] = [];
  const dropped: string[] = [];
  const perDoc = Math.max(60, Math.floor(budget / docs.length));
  for (const doc of docs) {
    const first = clip(doc.body.replace(/^## [^\n]*\n/u, "").split(/(?<=[.!?])\s/u)[0]?.replace(/\s+/g, " ").trim() ?? "", 220);
    const pages = canonPages(doc);
    const named = pages.length > 1 ? pages.map((page) => page.page) : [];
    let line = `- «${doc.title}»: ${first}`;
    if (named.length) {
      const room = perDoc - estimateTokens(line) - 8;
      const kept: string[] = [];
      for (const name of named) { if (estimateTokens(kept.concat(name).join("; ")) > room) break; kept.push(clip(name, 60)); }
      line += ` Pages: ${kept.join("; ")}${kept.length < named.length ? `; and ${named.length - kept.length} more` : ""}.`;
    } else if (pages.length > 1) line += ` (${pages.length} pages)`;
    if (estimateTokens([CANON_DIGEST_HEADER, ...lines, line].join("\n")) > budget) { dropped.push(doc.title); continue; }
    lines.push(line);
  }
  return { text: [CANON_DIGEST_HEADER, ...lines].join("\n"), dropped: dropped.map((title) => `canon digest: ${title}`) };
}

/** `recall` over the canon's pages: every word of the query (two letters or more) must occur; the best few pages. */
export function recallCanon(docs: Pick<Document, "title" | "body">[], query: string, limit = 3): { document: string; page: string; text: string }[] {
  const words = query.toLocaleLowerCase().split(/[^\p{L}\p{N}]+/u).filter((word) => word.length >= 2);
  if (!words.length) return [];
  const found: { page: CanonPage; score: number }[] = [];
  for (const doc of docs) for (const page of canonPages(doc)) {
    const lower = page.text.toLocaleLowerCase();
    if (!words.every((word) => lower.includes(word))) continue;
    found.push({ page, score: words.reduce((sum, word) => sum + lower.split(word).length - 1, 0) + (words.some((word) => page.page.toLocaleLowerCase().includes(word)) ? 5 : 0) });
  }
  return found.sort((a, b) => b.score - a.score).slice(0, limit).map(({ page }) => ({ document: page.document, page: page.page, text: clip(page.text, 1200) }));
}
