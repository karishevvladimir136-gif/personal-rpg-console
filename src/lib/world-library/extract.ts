// PLAY_4_LANDING_1 Part 1 item 4a (ii): the World Library reads PDF, DOCX and EPUB sources. Their text is extracted on
// the server and kept as the source's text, line by line, so the compiler reads it as it reads TXT and Markdown; the
// source keeps its own format. Pictures stay out. PDF through `unpdf` (pdf.js in one package, no dependencies of its
// own); DOCX and EPUB are ZIP files of XML read with Node's own zlib — no dependency.
import { inflateRawSync } from "node:zlib";

export type ExtractedFormat = "pdf" | "docx" | "epub";
export const EXTRACTED_FORMATS: readonly ExtractedFormat[] = ["pdf", "docx", "epub"];
/** What one source holds as text (the typed text's own limit). */
export const EXTRACTED_TEXT_MAX = 250_000;
export type Extraction = { text: string; status: "complete" | "partial"; gaps: string[] };

export class ExtractionError extends Error {
  constructor(message: string) { super(message); this.name = "ExtractionError"; }
}

// --- ZIP (DOCX, EPUB) ----------------------------------------------------------------------------------------------

/** The entries of a ZIP file by name (stored or deflated; the central directory is the truth). */
export function readZip(bytes: Uint8Array): Map<string, () => Uint8Array> {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let end = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) if (view.getUint32(i, true) === 0x06054b50) { end = i; break; }
  if (end < 0) throw new ExtractionError("not a ZIP file");
  const count = view.getUint16(end + 10, true);
  let at = view.getUint32(end + 16, true);
  const entries = new Map<string, () => Uint8Array>();
  const decoder = new TextDecoder();
  for (let n = 0; n < count; n++) {
    if (view.getUint32(at, true) !== 0x02014b50) throw new ExtractionError("a damaged ZIP directory");
    const method = view.getUint16(at + 10, true), size = view.getUint32(at + 20, true);
    const nameLength = view.getUint16(at + 28, true), extraLength = view.getUint16(at + 30, true), commentLength = view.getUint16(at + 32, true);
    const local = view.getUint32(at + 42, true);
    const name = decoder.decode(bytes.subarray(at + 46, at + 46 + nameLength));
    entries.set(name, () => {
      if (view.getUint32(local, true) !== 0x04034b50) throw new ExtractionError("a damaged ZIP entry");
      const start = local + 30 + view.getUint16(local + 26, true) + view.getUint16(local + 28, true);
      const data = bytes.subarray(start, start + size);
      if (method === 0) return data;
      if (method === 8) return new Uint8Array(inflateRawSync(data));
      throw new ExtractionError(`a ZIP entry packed by method ${method}`);
    });
    at += 46 + nameLength + extraLength + commentLength;
  }
  return entries;
}
const entryText = (zip: Map<string, () => Uint8Array>, name: string) => {
  const read = zip.get(name);
  if (!read) throw new ExtractionError(`no ${name}`);
  return new TextDecoder().decode(read());
};

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: "\"", apos: "'", nbsp: " ", mdash: "—", ndash: "–", hellip: "…", lsquo: "‘", rsquo: "’", ldquo: "“", rdquo: "”" };
export const decodeEntities = (text: string) => text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name: string) =>
  name[0] === "#" ? String.fromCodePoint(name[1] === "x" || name[1] === "X" ? parseInt(name.slice(2), 16) : parseInt(name.slice(1), 10)) : ENTITIES[name.toLowerCase()] ?? whole);

/** DOCX: each paragraph of the body a line; tabs and line breaks kept; drawings left out. */
export function docxText(bytes: Uint8Array): { text: string; pictures: boolean } {
  const xml = entryText(readZip(bytes), "word/document.xml");
  const body = xml.replace(/<w:(?:drawing|pict|object)\b[\s\S]*?<\/w:(?:drawing|pict|object)>/g, "");
  const lines: string[] = [];
  for (const paragraph of body.match(/<w:p\b[\s\S]*?<\/w:p>|<w:p\b[^>]*\/>/g) ?? []) {
    let line = "";
    for (const token of paragraph.match(/<w:t\b[^>]*>[\s\S]*?<\/w:t>|<w:tab\b[^>]*\/>|<w:br\b[^>]*\/>|<w:cr\b[^>]*\/>/g) ?? []) {
      if (token.startsWith("<w:tab")) line += "\t";
      else if (token.startsWith("<w:br") || token.startsWith("<w:cr")) line += "\n";
      else line += decodeEntities(token.replace(/^<w:t\b[^>]*>|<\/w:t>$/g, ""));
    }
    lines.push(line);
  }
  return { text: lines.join("\n"), pictures: body.length !== xml.length };
}

/** EPUB: the spine's documents in reading order; a block element a line; pictures left out. */
export function epubText(bytes: Uint8Array): { text: string; pictures: boolean } {
  const zip = readZip(bytes);
  const container = entryText(zip, "META-INF/container.xml");
  const opfPath = /full-path="([^"]+)"/.exec(container)?.[1];
  if (!opfPath) throw new ExtractionError("no package document");
  const opf = entryText(zip, opfPath);
  const base = opfPath.includes("/") ? opfPath.slice(0, opfPath.lastIndexOf("/") + 1) : "";
  const manifest = new Map<string, string>();
  for (const item of opf.match(/<item\b[^>]*>/g) ?? []) {
    const id = /\bid="([^"]+)"/.exec(item)?.[1], href = /\bhref="([^"]+)"/.exec(item)?.[1];
    if (id && href) manifest.set(id, href);
  }
  let pictures = false;
  const parts: string[] = [];
  for (const ref of opf.match(/<itemref\b[^>]*>/g) ?? []) {
    const href = manifest.get(/\bidref="([^"]+)"/.exec(ref)?.[1] ?? "");
    if (!href) continue;
    const name = decodeURIComponent(`${base}${href}`.split("#")[0]);
    const html = entryText(zip, name);
    if (/<(img|svg|image)\b/i.test(html)) pictures = true;
    // HTML's own line breaks are spaces; a block element's end is a line's
    const body = (/<body\b[^>]*>([\s\S]*)<\/body>/i.exec(html)?.[1] ?? html)
      .replace(/<(script|style|svg)\b[\s\S]*?<\/\1>/gi, "")
      .replace(/\s+/g, " ")
      .replace(/<br\b[^>]*>/gi, "\n")
      .replace(/<\/(p|div|h[1-6]|li|tr|blockquote|section|article|pre|dt|dd|figcaption)>/gi, "\n")
      .replace(/<[^>]+>/g, "");
    parts.push(decodeEntities(body).split("\n").map((line) => line.replace(/[ \t ]+/g, " ").trim()).join("\n"));
  }
  if (!parts.length) throw new ExtractionError("an empty spine");
  return { text: parts.join("\n"), pictures };
}

// --- PDF -----------------------------------------------------------------------------------------------------------

type PdfItem = { str?: string; hasEOL?: boolean; transform?: number[] };
/** PDF: each page's text items in reading order; a line ends where pdf.js marks one or the baseline moves. */
export async function pdfText(bytes: Uint8Array): Promise<{ text: string; pictures: boolean }> {
  const { getDocumentProxy } = await import("unpdf");
  let document: Awaited<ReturnType<typeof getDocumentProxy>>;
  try { document = await getDocumentProxy(new Uint8Array(bytes)); }
  catch (error) { throw new ExtractionError(`an unreadable PDF (${String((error as Error)?.message ?? error).slice(0, 80)})`); }
  const pages: string[] = [];
  try {
    for (let n = 1; n <= document.numPages; n++) {
      const page = await document.getPage(n);
      const content = await page.getTextContent();
      const lines: string[] = [];
      let line = "", y: number | null = null;
      for (const item of content.items as PdfItem[]) {
        if (typeof item.str !== "string") continue;
        const baseline: number | null = item.transform?.[5] ?? y;
        if (y !== null && baseline !== null && Math.abs(baseline - y) > 2 && line) { lines.push(line); line = ""; }
        line += item.str;
        y = baseline ?? y;
        if (item.hasEOL) { lines.push(line); line = ""; }
      }
      if (line) lines.push(line);
      pages.push(lines.map((row) => row.replace(/\s+$/u, "")).join("\n"));
    }
  } finally { await document.cleanup?.().catch?.(() => undefined); }
  return { text: pages.join("\n"), pictures: false };
}

// --- the source's text -------------------------------------------------------------------------------------------

/** Line ends as LF, no trailing spaces, at most one empty line in a row, no empty lines at either end. */
export function tidyLines(text: string): string {
  return text.replace(/\r\n?/g, "\n").split("\n").map((line) => line.replace(/[ \t ]+$/u, "")).join("\n")
    .replace(/\n{3,}/g, "\n\n").replace(/^\n+|\n+$/g, "");
}

/** The text of a PDF, DOCX or EPUB file as the Library keeps it (its pictures are left out by design, not a gap). Longer
 * than a source holds: kept up to the last whole line within the limit, «partial», with a gap that says so. Nothing
 * readable: an ExtractionError. */
export async function extractSourceText(format: ExtractedFormat, bytes: Uint8Array): Promise<Extraction> {
  const read = format === "pdf" ? await pdfText(bytes) : format === "docx" ? docxText(bytes) : epubText(bytes);
  const text = tidyLines(read.text);
  if (!text.trim()) throw new ExtractionError("no text in the file (a scan reads as pictures, and pictures are not read)");
  const gaps: string[] = [];
  let kept = text;
  if (text.length > EXTRACTED_TEXT_MAX) {
    const cut = text.lastIndexOf("\n", EXTRACTED_TEXT_MAX);
    kept = text.slice(0, cut > 0 ? cut : EXTRACTED_TEXT_MAX);
    gaps.push(`The file's text runs to ${text.length.toLocaleString("en")} characters; a source holds ${EXTRACTED_TEXT_MAX.toLocaleString("en")}, so the text after line ${kept.split("\n").length} is not kept. Save the rest as another source.`);
  }
  return { text: kept, status: gaps.length ? "partial" : "complete", gaps };
}
