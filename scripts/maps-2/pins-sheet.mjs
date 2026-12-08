// MAPS_2 Part 1 item 2: the pins' contact sheet — every painting of the proof with its pins before (the sketch's point: a
// hollow white ring) and after the pass (a gold dot where the pass moved it, the line from where it was; a dashed red ring:
// «approx.», left on the sketch's point), each pin's confidence beside it, and the 3C ruler's own point (a small cyan
// cross) where the ruler measured one. Drawn by the browser from results.json (no model call, $0).
//   node scripts/maps-2/pins-sheet.mjs [--in docs/runs/maps-2/pins/results.json] [--out docs/runs/maps-2/pins-sheet.jpg] [--only a,b] [--cols 3]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : null);
const input = flag("--in") ?? "docs/runs/maps-2/pins/results.json";
const out = flag("--out") ?? "docs/runs/maps-2/pins-sheet.jpg";
const only = flag("--only")?.split(",") ?? null;
const cols = Number(flag("--cols") ?? 3);
const tileW = Number(flag("--width") ?? 560);
const require = createRequire(import.meta.url);
const { chromium } = (() => { try { return require("playwright"); } catch { return require(process.env.PLAYWRIGHT_MODULE ?? "playwright"); } })();

const data = JSON.parse(readFileSync(input, "utf8"));
const rows = data.rows.filter((row) => !row.error && (!only || only.includes(row.id)));
const esc = (text) => String(text).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
const dataUri = (file) => `data:image/jpeg;base64,${readFileSync(path.resolve(file)).toString("base64")}`;

const tiles = rows.map((row) => {
  const h = Math.round(tileW * row.height / row.width);
  const P = (point) => ({ x: point.x * tileW, y: point.y * h });
  const marks = row.things.map((thing) => {
    const parts = [];
    const b = thing.before ? P(thing.before) : null, a = thing.after ? P(thing.after) : null;
    if (thing.ruler) { const r = P(thing.ruler); parts.push(`<path d="M${r.x - 5} ${r.y}h10M${r.x} ${r.y - 5}v10" stroke="#4fd8e8" stroke-width="2"/>`); }
    if (b && thing.outcome === "approx") parts.push(`<circle cx="${b.x}" cy="${b.y}" r="9" fill="none" stroke="#ff5a4a" stroke-width="2.5" stroke-dasharray="4 3"/>`);
    else if (b) parts.push(`<circle cx="${b.x}" cy="${b.y}" r="8" fill="none" stroke="#fff" stroke-width="2"/>`);
    if (thing.outcome === "moved" && a && b) parts.push(`<line x1="${b.x}" y1="${b.y}" x2="${a.x}" y2="${a.y}" stroke="#f3d98f" stroke-width="2"/><circle cx="${a.x}" cy="${a.y}" r="6" fill="#e0b24a" stroke="#14110e" stroke-width="1.5"/>`);
    if (thing.outcome === "kept" && b) parts.push(`<circle cx="${b.x}" cy="${b.y}" r="4" fill="#e0b24a"/>`);
    const at = thing.outcome === "moved" && a ? a : b;
    if (at) parts.push(`<text x="${at.x + 9}" y="${at.y - 7}" class="t">${esc(thing.label.slice(0, 18))}${thing.confidence !== null ? ` ${thing.confidence.toFixed(2)}` : " —"}</text>`);
    return parts.join("");
  }).join("");
  const ruler = row.rulerMedian ? ` · vs ruler ${row.rulerMedian.before}% → ${row.rulerMedian.after}%` : "";
  return `<figure><div class="pic" style="width:${tileW}px;height:${h}px"><img src="${dataUri(row.file)}" width="${tileW}" height="${h}"/>
    <svg width="${tileW}" height="${h}" viewBox="0 0 ${tileW} ${h}">${marks}</svg></div>
    <figcaption><b>${esc(row.id)}</b> — ${esc(row.painter)}<br/>moved ${row.moved} · kept ${row.kept} · approx. ${row.approx} of ${row.asked}${ruler} · $${(row.costUsdMicros / 1e6).toFixed(4)}</figcaption></figure>`;
}).join("");
const legend = `<p class="legend"><span class="w">○</span> before: the sketch's point · <span class="g">●</span> after: moved by the pass (the line from before) · small <span class="g">●</span> in a ring: the pass found it in place · <span class="r">◌</span> «approx.»: not found (or unsure) — stays on the sketch's point · <span class="c">+</span> 3C ruler's point · the number: the pass's confidence</p>`;
const html = `<!doctype html><html><head><style>
 body{margin:0;padding:16px;background:#14110e;color:#efe6d4;font:13px/1.35 system-ui,sans-serif}
 h1{font-size:18px;margin:0 0 4px} .legend{margin:0 0 12px;color:#cfc3ab} .w{color:#fff} .g{color:#e0b24a} .r{color:#ff5a4a} .c{color:#4fd8e8}
 .grid{display:grid;grid-template-columns:repeat(${cols},${tileW}px);gap:14px}
 figure{margin:0} .pic{position:relative} .pic img,.pic svg{position:absolute;left:0;top:0} figcaption{margin-top:4px;color:#d8ccb4}
 .t{font:600 11px system-ui,sans-serif;fill:#fff;paint-order:stroke;stroke:#000;stroke-width:3px}
</style></head><body><h1>MAPS_2 Part 1 — the pins before and after the pass (${esc(data.model)}, one call per painting)</h1>${legend}<div class="grid">${tiles}</div></body></html>`;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: cols * tileW + (cols - 1) * 14 + 32, height: 800 }, deviceScaleFactor: 1 });
await page.setContent(html, { waitUntil: "load" });
await page.screenshot({ path: out, fullPage: true, type: "jpeg", quality: 82 });
await browser.close();
console.log(`${out}: ${rows.length} paintings`);
