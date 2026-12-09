// PLAY_4_LANDING_1 Part 1 item 4a: the synthetic five-file world («Orrowen», tests/fixtures/world-1/*.md) saved as PDF,
// EPUB and DOCX by tools other than the app — Chromium prints the text (one line a line, never wrapped), pandoc packs
// an EPUB, LibreOffice writes a DOCX — so the Library's reader is tested on files it did not write. Run once; the files
// are committed under tests/fixtures/world-1/{pdf,epub,docx}/. No network, no keys.
import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const DIR = "tests/fixtures/world-1";
const files = readdirSync(DIR).filter((name) => /^\d\d_.*\.md$/.test(name)).sort();
const escape = (text) => text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const work = mkdtempSync(path.join(tmpdir(), "orrowen-"));
for (const kind of ["pdf", "epub", "docx"]) mkdirSync(path.join(DIR, kind), { recursive: true });

const EPUB_PY = `
import sys, zipfile
chapter, title, out = sys.argv[1:4]
opf = f"""<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">urn:orrowen:{title}</dc:identifier><dc:title>{title}</dc:title><dc:language>en</dc:language><meta property="dcterms:modified">2026-12-09T00:00:00Z</meta></metadata>
  <manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/><item id="c1" href="text/chapter.xhtml" media-type="application/xhtml+xml"/></manifest>
  <spine><itemref idref="c1"/></spine>
</package>
"""
nav = f"""<?xml version="1.0" encoding="UTF-8"?>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>{title}</title></head><body><nav epub:type="toc"><ol><li><a href="text/chapter.xhtml">{title}</a></li></ol></nav></body></html>
"""
container = """<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>
"""
with zipfile.ZipFile(out, "w") as z:
    z.writestr(zipfile.ZipInfo("mimetype", (2026, 12, 9, 0, 0, 0)), "application/epub+zip", compress_type=zipfile.ZIP_STORED)
    for name, data in [("META-INF/container.xml", container), ("OEBPS/content.opf", opf), ("OEBPS/nav.xhtml", nav), ("OEBPS/text/chapter.xhtml", open(chapter, encoding="utf-8").read())]:
        z.writestr(zipfile.ZipInfo(name, (2026, 12, 9, 0, 0, 0)), data, compress_type=zipfile.ZIP_DEFLATED)
`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const name of files) {
  const base = name.replace(/\.md$/, "");
  const text = readFileSync(path.join(DIR, name), "utf8").replace(/\n$/, "");
  const lines = text.split("\n");
  // PDF: the text as printed, monospace, landscape, never wrapped
  await page.setContent(`<!doctype html><meta charset="utf-8"><title>${base}</title><pre style="font: 8pt 'DejaVu Sans Mono', monospace; white-space: pre; margin: 0">${escape(text)}</pre>`);
  await page.pdf({ path: path.join(DIR, "pdf", `${base}.pdf`), format: "A4", landscape: true, margin: { top: "12mm", bottom: "12mm", left: "12mm", right: "12mm" } });
  // EPUB: one paragraph a line, packed by Python's zipfile
  const chapter = path.join(work, `${base}.xhtml`);
  writeFileSync(chapter, `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops" lang="en">\n<head>\n  <meta charset="utf-8" />\n  <title>${base}</title>\n</head>\n<body>\n<section>\n${lines.map((line) => `  <p>${escape(line)}</p>`).join("\n")}\n</section>\n</body>\n</html>\n`);
  execFileSync("python3", ["-I", "-c", EPUB_PY, chapter, base, path.join(DIR, "epub", `${base}.epub`)]);
  // DOCX: the text file through LibreOffice (one paragraph a line)
  const txt = path.join(work, `${base}.txt`);
  writeFileSync(txt, `${text}\n`);
  execFileSync("soffice", ["--headless", "--infilter=Text (encoded):UTF8,LF,,,", "--convert-to", "docx:MS Word 2007 XML", "--outdir", work, txt], { stdio: "ignore" });
  renameSync(path.join(work, `${base}.docx`), path.join(DIR, "docx", `${base}.docx`));
  console.log("saved", base);
}
await browser.close();
