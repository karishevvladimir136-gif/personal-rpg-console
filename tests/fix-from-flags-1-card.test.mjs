// FIX_FROM_FLAGS_1 Part 3 (flags 9, 10): the roll card — the settled state is the thing (a lit die, «Natural 1» as the word,
// «total 10 vs DC 10» once, the chips once, the band glowing for a 20 and a 1 while on screen), the 1.5–2 s tumble on the
// card's first view (an unseen mark cleared once seen), the die itself the replay, the ruling folded and written to the
// player, the outcome off the card's face, «Void this roll» small and in owner mode only. $0.
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import vm from "node:vm";
import test from "node:test";
import ts from "typescript";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { TUMBLE_MS } from "../src/components/dice/die-model.ts";
import { DEMO_ROLL_DURATION_MS } from "../src/lib/dice-preview.ts";

const src = (file) => readFileSync(new URL(`../${file}`, import.meta.url), "utf8");

const arcana = { id: "pit-arcana", kind: "skill", actorId: "hero", actorName: "Ysolde Marr", dice: [1], kept: 1, modifier: 9, total: 10, success: false, dc: 10, advantage: "normal",
  interactive: false, canReroll: false, rollNumber: 1, reason: "Arcana: something wrong in the air", natural: "fumble", difficulty: "normal",
  addends: [{ source: "Arcana", value: 9, kind: "sheet" }] };

// the screen, rendered: the loader of tests/live2d-ui.test.mjs (TSX transpiled in memory; CSS modules as their class names)
const require = createRequire(import.meta.url);
const root = fileURLToPath(new URL("../src/", import.meta.url));
const stubs = {
  [resolve(root, "components/language-context.tsx")]: { useLanguage: () => ({ language: "en", setLanguage() {}, t: (phrase, values) => (values ? phrase.replace(/\{(\w+)\}/g, (_, key) => String(values[key])) : phrase) }), LanguageProvider: ({ children }) => children },
  "next/link": { __esModule: true, default: ({ href, children, ...rest }) => createElement("a", { href: typeof href === "string" ? href : "#", ...rest }, children) },
  "next/navigation": { usePathname: () => "/", useRouter: () => ({ push() {}, replace() {} }), useSearchParams: () => new URLSearchParams() },
  "server-only": {},
};
function loader() {
  const cache = new Map();
  function load(path) {
    if (cache.has(path)) return cache.get(path);
    const output = ts.transpileModule(readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true, target: ts.ScriptTarget.ES2022 } }).outputText;
    const loaded = { exports: {} };
    cache.set(path, loaded.exports);
    const file = (target) => (existsSync(target) && !target.endsWith("/") ? target : existsSync(`${target}.tsx`) ? `${target}.tsx` : existsSync(`${target}.ts`) ? `${target}.ts` : `${target}/index.tsx`);
    const localRequire = (name) => {
      if (name in stubs) return stubs[name];
      if (name.endsWith(".css")) return new Proxy({}, { get: (_, key) => (typeof key === "string" ? key : "") });
      if (name.startsWith("@/") || name.startsWith(".")) {
        const target = file(name.startsWith("@/") ? resolve(root, name.slice(2).replace(/\.tsx?$/, "")) : resolve(dirname(path), name.replace(/\.tsx?$/, "")));
        return target in stubs ? stubs[target] : load(target);
      }
      return require(name);
    };
    vm.runInThisContext(`(function(require,module,exports) { ${output}\n })`, { filename: path })(localRequire, loaded, loaded.exports);
    cache.set(path, loaded.exports);
    return loaded.exports;
  }
  return load;
}
const load = loader();

async function render(check, props = {}) {
  const { GameplayCheck } = load(resolve(root, "components/gameplay-dice.tsx"));
  return renderToStaticMarkup(createElement(GameplayCheck, { check, ready: false, ...props }));
}

test("flag 10: the settled card says the sum once — «Natural 1», «total 10 vs DC 10», one chip; no equation, no «Die: 1»", async () => {
  const html = await render(arcana, { outcome: "You find nothing outside yourself.",
    ruling: { check: "Arcana, normal: you have no spell for this — training only", cost: "a few breaths with your eyes shut", ceiling: "a direction and a feeling" } });
  assert.match(html, /data-testid="card-word"><span class="moment-word">Natural 1<\/span>/);
  assert.match(html, /data-testid="card-against">total <b>10<\/b> vs DC 10<\/p>/);
  assert.equal((html.match(/\d+\s*\+\s*\d+\s*=\s*\d+/g) ?? []).length, 0, "no «1 + 9 = 10» anywhere on the card");
  assert.ok(!/Die: 1/.test(html), "no «Die: 1» line");
  assert.equal((html.match(/data-testid="die-roll"/g) ?? []).length, 1, "the die once");
  assert.equal((html.match(/>\+9<\/b>/g) ?? []).length, 1, "the bonus chip once");
  assert.ok(!html.includes("A natural one"), "the old word is gone");
  // the outcome stays in the prose; the ruling folds under «how it was ruled», closed, labelled to the player
  assert.ok(!html.includes("You find nothing outside yourself") && !html.includes("card-outcome"));
  assert.match(html, /<details class="moment-how" data-testid="card-ruling"><summary>how it was ruled<\/summary>/);
  assert.ok(!/<details[^>]*open/.test(html), "closed by default");
  assert.match(html, /<dt>Your roll<\/dt><dd>Arcana, normal: you have no spell for this — training only<\/dd>/);
  assert.match(html, /<dt>What it costs you<\/dt>/);
  // the die is the replay button; «Replay presentation» a small link at the foot
  assert.match(html, /<button type="button" class="gameplay-die moment-die" aria-label="Replay the roll" title="Replay the roll" data-testid="card-die">/);
  assert.match(html, /<div class="moment-foot"><button type="button" class="text-link moment-replay">Replay presentation<\/button>/);
  assert.match(html, /data-natural="fumble"[^>]*data-testid="card-verdict">CRITICAL FAILURE/);
});

test("an attack says «vs AC»; with no number the difficulty in words; a natural 20 is «Natural 20»", async () => {
  const hit = await render({ ...arcana, id: "hit", kind: "attack", dice: [14], kept: 14, modifier: 5, total: 19, success: true, natural: null, dc: 15, reason: "Attack: shortsword" });
  assert.match(hit, /<span class="moment-word">Hit<\/span>/);
  assert.match(hit, /total <b>19<\/b> vs AC 15/);
  const words = await render({ ...arcana, id: "words", dice: [20], kept: 20, total: 29, success: true, natural: "crit", dc: null, difficulty: "hard" });
  assert.match(words, /<span class="moment-word">Natural 20<\/span>/);
  assert.match(words, /total <b>29<\/b> · a hard task/);
});

test("flag 9: the die as a lit object; the tumble 1.5–2 s on the first view; the glow for a 20 and a 1 while on screen; reduced motion honoured", () => {
  assert.ok(TUMBLE_MS >= 1500 && TUMBLE_MS <= 2000);
  assert.equal(DEMO_ROLL_DURATION_MS, TUMBLE_MS);
  const die = src("src/components/dice/die-roll.tsx");
  assert.match(die, /<radialGradient id=\{lit\} cx="34%" cy="26%" r="82%">/);
  assert.match(die, /<polygon className=\{d\.rim\}/);
  assert.match(die, /dominantBaseline="central"/, "the number centred in the face");
  const dieCss = src("src/components/dice/die-roll.module.css");
  assert.match(dieCss, /animation: glow 2\.4s ease-in-out infinite;/, "the 20 glows as long as it is shown");
  assert.match(dieCss, /ember 2\.4s ease-in-out 420ms infinite/, "the 1 too, in its colour");
  assert.match(dieCss, /@media \(prefers-reduced-motion: reduce\) \{[\s\S]*the glow stays, still/);
  const card = src("src/components/gameplay-dice.tsx");
  assert.match(card, /if \(!element \|\| ready \|\| autoRoll \|\| wasSeen\(key\) \|\| typeof IntersectionObserver === "undefined"\) return;/, "an unseen card only");
  assert.match(card, /markSeen\(key\);\s*playback\.current\?\.play\(window\.matchMedia\("\(prefers-reduced-motion: reduce\)"\)\.matches, true\);/, "seen, then the tumble (reduced motion: settled)");
  assert.match(card, /const seenKey = \(check: Pick<VisibleCheck, "id" \| "rollNumber">\) => `\$\{check\.id\}:\$\{check\.rollNumber \?\? 1\}`;/, "a reroll is a new roll to see");
  const css = src("src/app/gameplay.css");
  assert.match(css, /\.moment-band\[data-natural="crit"\] \{\s*animation: moment-flash 900ms ease-out 1, moment-glow 2\.6s ease-in-out 900ms infinite;/);
  assert.match(css, /\.moment-band\[data-natural="fumble"\] \{\s*animation: moment-flash-dark 900ms ease-out 1, moment-glow-dark 2\.6s ease-in-out 900ms infinite;/);
});

test("flag 10: «Void this roll» a small link at the foot, in owner mode only (a setting of this device, off by default)", () => {
  const timeline = src("src/components/registry/turn-timeline.tsx");
  assert.match(timeline, /\) : canVoid && ownerMode && hero && voidable\(turn, check\) \? \(/);
  assert.match(timeline, /data-testid="card-void">\s*\{c\("Отменить этот бросок", "Void this roll"\)\}/);
  const mode = src("src/lib/ui/owner-mode.ts");
  assert.match(mode, /window\.localStorage\.getItem\(OWNER_MODE_KEY\) === "1"/, "off unless switched on");
  assert.match(src("src/components/registry/owner-screen.tsx"), /data-testid="owner-mode"/);
  assert.match(src("src/components/dice/dice-preview.tsx"), /testid="dice-settled"/, "/preview/dice shows the settled cards");
});
