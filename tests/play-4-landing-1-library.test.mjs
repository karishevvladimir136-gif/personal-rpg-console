// PLAY_4_LANDING_1 Part 1 item 4a (docs/stages/PLAY_4_LANDING_1.md): the World Library's two gaps WORLD_1 found — (i) the
// compile job ends «completed» when the owner approves its pack; (ii) PDF, DOCX and EPUB sources are read (their text
// extracted on the server, pictures left out). The synthetic five-file world («Orrowen», tests/fixtures/world-1) saved
// as PDF (Chromium), EPUB (Python's zipfile) and DOCX (LibreOffice) by scripts/play-4-landing-1/library-fixtures.mjs
// compiles to the same pack as the Markdown. In memory and on disposable PGlite (every migration); no live calls.
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { authoringFixture, approveInput, id } from "./wave2-library-fixtures.mjs";
import { waveFixture } from "./wave1-integration-fixture.mjs";
import { createRpcLibraryStore } from "../src/lib/world-library/store.ts";
import { createOwnerLibraryAuthoring } from "../src/lib/world-library/authoring.ts";
import { extractSourceText, EXTRACTED_TEXT_MAX, readZip } from "../src/lib/world-library/extract.ts";

const dir = new URL("./fixtures/world-1/", import.meta.url);
const names = readdirSync(dir).filter((name) => /^\d\d_.*\.md$/.test(name)).sort().map((name) => name.replace(/\.md$/, ""));

/** The five files saved in one format, compiled and stepped to the owner's review. */
async function compile(service, format) {
  const sources = [];
  for (const name of names) {
    const common = { action: "source.save", operationId: id(), sourceId: null, expectedVersionId: null, title: name, author: "WORLD_1 fixture", visibility: "private", knowledge: "source" };
    sources.push(await service.execute(format === "md"
      ? { ...common, format, text: readFileSync(new URL(`${name}.md`, dir), "utf8") }
      : { ...common, format, data: readFileSync(new URL(`${format}/${name}.${format}`, dir)).toString("base64") }));
  }
  let job = await service.execute({ action: "compiler.start", operationId: id(), sourcePriority: sources.map((row) => row.versionId), maxUnits: 480 });
  for (let step = 0; step < 4; step++) job = await service.execute({ action: "compiler.step", operationId: id(), expectedVersionId: job.versionId });
  const index = await service.read();
  const pack = await service.pack(index.packs.find((row) => row.status === "draft" || row.status === undefined)?.versionId ?? index.packs[0].versionId);
  return { sources, job, index, pack };
}

/** A pack as the owner reads it, without what names the records (ids, versions) or the originals' bytes (digests of the
 * whole source: a Markdown file ends in a newline, an extracted text does not). */
function shape(body) {
  const seen = new Map();
  const uuid = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
  const text = JSON.stringify({ ...body, inputDigest: null }).replace(uuid, (value) => {
    if (!seen.has(value)) seen.set(value, `id${seen.size}`);
    return seen.get(value);
  });
  return JSON.parse(text);
}

test("PLAY_4_LANDING_1 4a: each of the five files reads back from PDF, EPUB and DOCX line for line as its Markdown", async () => {
  for (const name of names) {
    const markdown = readFileSync(new URL(`${name}.md`, dir), "utf8").replace(/\n$/, "");
    for (const format of ["pdf", "epub", "docx"]) {
      const read = await extractSourceText(format, new Uint8Array(readFileSync(new URL(`${format}/${name}.${format}`, dir))));
      assert.equal(read.status, "complete", `${name}.${format}`);
      assert.deepEqual(read.gaps, []);
      assert.equal(read.text, markdown, `${name}.${format}`);
    }
  }
});

test("PLAY_4_LANDING_1 4a: the five-file world saved as PDF, as EPUB and as DOCX compiles to the same pack as the Markdown", async () => {
  const markdown = await compile(authoringFixture().service, "md");
  assert.equal(markdown.pack.body.claims.length, 123);
  assert.equal(markdown.pack.body.entities.length, 28);
  for (const format of ["pdf", "epub", "docx"]) {
    const f = authoringFixture();
    const compiled = await compile(f.service, format);
    const sources = (await f.service.read()).sources;
    assert.ok(sources.every((row) => row.format === format), `the sources keep their format (${format})`);
    const detail = await f.service.source(compiled.sources[0].versionId);
    assert.match(detail.text, /^# location: Kestrelmark\ncapital: |^# location: Kestrelmark\nkind: realm/, "the source's text is the file's");
    assert.deepEqual(shape(compiled.pack.body), shape(markdown.pack.body), `${format}: the same pack`);
    assert.ok(compiled.pack.evidence.every((row) => typeof row.excerpt === "string" && !row.excerpt.startsWith("This format has no text preview")), "every claim's evidence quotes the file's text");
  }
});

test("PLAY_4_LANDING_1 4a: an approved pack ends its compile job «completed»; a replayed approval writes nothing more", async () => {
  const f = authoringFixture();
  const { pack, job } = await compile(f.service, "pdf");
  const stateOf = async () => (await f.service.read()).jobs.find((row) => row.id === job.id).status;
  assert.equal(await stateOf(), "awaiting_review");
  const input = approveInput(pack);
  const approved = await f.service.execute(input);
  assert.equal((await f.service.pack(approved.versionId)).body.status, "approved");
  assert.equal(await stateOf(), "completed");
  const before = (await f.service.read()).jobs.find((row) => row.id === job.id).versionId;
  await f.service.execute(input);
  assert.equal((await f.service.read()).jobs.find((row) => row.id === job.id).versionId, before, "the replay leaves the job as it was");
});

test("PLAY_4_LANDING_1 4a on PGlite (every migration): PDF sources compile in the database's own check, the pack is approved, the job is «completed»", async () => {
  const f = await waveFixture();
  try {
    const service = createOwnerLibraryAuthoring(f.owner, createRpcLibraryStore(f.owner, f.library));
    const { pack, job, sources } = await compile(service, "pdf");
    assert.equal(pack.body.status, "draft");
    assert.equal(pack.body.claims.length, 123);
    assert.equal((await service.source(sources[2].versionId)).format, "pdf");
    await service.execute(approveInput(pack));
    assert.equal((await service.read()).jobs.find((row) => row.id === job.id).status, "completed");
  } finally { await f.db.close(); }
});

test("PLAY_4_LANDING_1 4a: a damaged or mislabelled file is refused, never an empty source; an over-long text is kept «partial» with a gap", async () => {
  const f = authoringFixture();
  const common = { action: "source.save", operationId: id(), sourceId: null, expectedVersionId: null, title: "Broken", author: null, visibility: "private", knowledge: "source" };
  const pdf = readFileSync(new URL("pdf/03_legends.pdf", dir));
  await assert.rejects(f.service.execute({ ...common, format: "epub", data: pdf.toString("base64") }), (error) => error.code === "validation", "a PDF is no EPUB");
  await assert.rejects(f.service.execute({ ...common, format: "pdf", data: Buffer.from("not a pdf at all").toString("base64") }), (error) => error.code === "validation");
  await assert.rejects(f.service.execute({ ...common, format: "pdf", data: "%%%" }), (error) => error.code === "validation", "not base64");
  await assert.rejects(f.service.execute({ ...common, format: "txt", data: pdf.toString("base64") }), (error) => error.code === "validation", "a typed format takes text");
  assert.equal((await f.service.read()).sources.length, 0);
  // an over-long DOCX: the text up to the last whole line within a source's limit, «partial», the gap says where
  const docx = readZip(new Uint8Array(readFileSync(new URL("docx/03_legends.docx", dir))));
  assert.ok(docx.has("word/document.xml"));
  const line = "kind: legend — a line of a long book that runs on and on across the page";
  const paragraphs = Array.from({ length: Math.ceil((EXTRACTED_TEXT_MAX * 1.2) / (line.length + 1)) }, () => `<w:p><w:r><w:t>${line}</w:t></w:r></w:p>`).join("");
  const long = await import("node:zlib").then(({ deflateRawSync }) => zipOf({ "word/document.xml": `<w:document><w:body>${paragraphs}</w:body></w:document>` }, deflateRawSync));
  const read = await extractSourceText("docx", long);
  assert.equal(read.status, "partial");
  assert.ok(read.text.length <= EXTRACTED_TEXT_MAX && read.text.endsWith(line));
  assert.match(read.gaps[0], /a source holds 250,000/);
});

/** A small ZIP (deflated entries) for the over-long case. */
function zipOf(files, deflate) {
  const parts = [], central = [];
  let offset = 0;
  for (const [name, text] of Object.entries(files)) {
    const raw = Buffer.from(text), packed = deflate(raw), nameBytes = Buffer.from(name);
    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(8, 8);
    local.writeUInt32LE(packed.length, 18); local.writeUInt32LE(raw.length, 22); local.writeUInt16LE(nameBytes.length, 26);
    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0); entry.writeUInt16LE(20, 4); entry.writeUInt16LE(20, 6); entry.writeUInt16LE(8, 10);
    entry.writeUInt32LE(packed.length, 20); entry.writeUInt32LE(raw.length, 24); entry.writeUInt16LE(nameBytes.length, 28); entry.writeUInt32LE(offset, 42);
    parts.push(local, nameBytes, packed); central.push(entry, nameBytes);
    offset += 30 + nameBytes.length + packed.length;
  }
  const directory = Buffer.concat(central), end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(central.length / 2, 8); end.writeUInt16LE(central.length / 2, 10);
  end.writeUInt32LE(directory.length, 12); end.writeUInt32LE(offset, 16);
  return new Uint8Array(Buffer.concat([...parts, directory, end]));
}
