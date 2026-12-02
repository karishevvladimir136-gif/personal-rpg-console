// MERGE_PLAY_2 amendments 3–4: «Style drift» — every ready painting of the walk-through's campaign and its style reference,
// read through the app's own same-origin doors (the sandbox owner's session; no provider call, $0), saved for the measure
// (scripts/engine/merge-play-2-drift.py: |Δsat| and |Δval| to the reference, and the strip).
//   node scripts/engine/merge-play-2-drift.mjs <walkDir>
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
const [dir] = process.argv.slice(2);
const { campaignId } = JSON.parse(readFileSync(path.join(dir, "campaign.json"), "utf8"));
const base = `http://127.0.0.1:${process.env.RPG_SANDBOX_APP_PORT || 3100}`;
const out = path.join(dir, "drift");
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage();
await page.goto(`${base}/campaigns`, { waitUntil: "load" });
const board = await page.evaluate(async (id) => (await fetch(`/api/visual-frame?action=pictures&campaignId=${id}`)).json(), campaignId);
const snapshot = await page.evaluate(async (id) => (await fetch(`/api/campaigns/${id}`)).json(), campaignId);
const names = new Map(snapshot.locations.map((row) => [row.id, row.name]));
const pictures = (board.pictures ?? board.board?.pictures ?? []).filter((row) => row.status === "ready" && !row.hidden);
const save = async (url, file) => {
  const bytes = await page.evaluate(async (u) => { const r = await fetch(u); if (!r.ok) return null; return [...new Uint8Array(await r.arrayBuffer())]; }, url);
  if (bytes) writeFileSync(path.join(out, file), Buffer.from(bytes));
  return !!bytes;
};
const rows = [];
if (await save(`/api/place/style?campaignId=${campaignId}`, "reference.img")) rows.push({ file: "reference.img", role: "reference" });
for (const row of pictures) {
  const file = `${row.composition}-${row.id.slice(0, 8)}.img`;
  if (await save(`/api/place/picture?campaignId=${campaignId}&pictureId=${row.id}`, file))
    rows.push({ file, role: row.composition, model: row.model, place: names.get(row.subjectId) ?? null, map: row.shot?.twoHands?.map ?? null, detail: !!row.shot?.twoHands?.detail });
}
writeFileSync(path.join(out, "pictures.json"), JSON.stringify(rows, null, 1));
console.log(JSON.stringify(rows.map((row) => `${row.role} ${row.model ?? ""} ${row.place ?? ""}`), null, 1));
await browser.close();
