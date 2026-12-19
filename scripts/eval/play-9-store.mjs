// Local, disposable campaigns only. A checkpoint is one atomic file containing
// both the runner's cursor and the entire database, including pending turns.
// Keep these files private. They contain the referee's notes and unrevealed plans.
import { PGlite } from "@electric-sql/pglite";
import { randomUUID } from "node:crypto";
import { createWriteStream } from "node:fs";
import { mkdir, readFile, readdir, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { pipeline } from "node:stream/promises";
import { isDeepStrictEqual } from "node:util";
import { constants, createZstdCompress, zstdDecompressSync } from "node:zlib";
import { attachLoop, loopCampaign } from "../../tests/dm-loop-fixture.mjs";
import { bindFixture } from "../../tests/phase35-storage-fixture.mjs";

const format = "play-9-v1";
const folder = new URL("../../supabase/migrations/", import.meta.url);

async function restore(bytes, example) {
  const data = zstdDecompressSync(bytes);
  const end = data.indexOf(10);
  if (end < 0) throw new Error("Missing campaign checkpoint header");
  const meta = JSON.parse(data.toString("utf8", 0, end));
  const files = (await readdir(folder)).filter(f => f.endsWith(".sql")).sort();
  if (meta.format !== format || !isDeepStrictEqual(files, meta.files) || !isDeepStrictEqual(meta.example, example))
    throw new Error("Campaign checkpoint does not match this scenario or migration set");
  const db = new PGlite({ loadDataDir: new Blob([data.subarray(end + 1)]) });
  try {
    await db.waitReady;
    const f = await bindFixture({ db, owner: meta.owner, other: meta.other, folder, files });
    f.cid = meta.cid;
    f.hero = meta.hero;
    const c = await attachLoop(f, { instructions: "ru", dice: meta.dice });
    if (c.hero !== meta.hero || c.npc !== meta.npc) throw new Error("Campaign actors changed on restore");
    return { c, progress: meta.progress };
  } catch (error) {
    await db.close().catch(() => {});
    throw error;
  }
}

/** One writer per directory. Pass a JSON cursor including any pending input to
 * checkpoint() only after a turn settles or pauses. The closing call never
 * overwrites the last good checkpoint. No provider objects or credentials. */
export async function openTable({ example, dir }) {
  await mkdir(dir, { recursive: true, mode: 0o700 });
  const file = join(dir, "table.p9");
  const bytes = await readFile(file).catch(error => {
    if (error.code !== "ENOENT") throw error;
    return null;
  });
  const { c, progress } = bytes ? await restore(bytes, example) : {
    c: await loopCampaign({ example, language: "ru", instructions: "ru", startMinutes: 480 }),
    progress: null,
  };
  const table = { c, resumed: bytes !== null, progress, close: () => c.f.db.close(), checkpoint };
  async function checkpoint(next = table.progress) {
    const header = JSON.stringify({ format, example, files: c.f.files, owner: c.owner, other: c.f.other,
      cid: c.cid, hero: c.hero, npc: c.npc, dice: c.diceState(), progress: next });
    const image = await c.f.db.dumpDataDir("none");
    const pending = join(dir, "table-" + randomUUID() + ".tmp");
    const out = createWriteStream(pending, { flags: "wx", mode: 0o600, flush: true });
    try {
      // Stream compression avoids another uncompressed copy of the growing database.
      const packed = createZstdCompress({ params: {
        [constants.ZSTD_c_compressionLevel]: 1, [constants.ZSTD_c_checksumFlag]: 1,
      } });
      await pipeline(async function* () {
        yield Buffer.from(header + "\n");
        yield* image.stream();
      }, packed, out);
      await rename(pending, file);
      table.progress = JSON.parse(header).progress;
      return out.bytesWritten;
    } finally {
      await rm(pending, { force: true });
    }
  }
  return table;
}
