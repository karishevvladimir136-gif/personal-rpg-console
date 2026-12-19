import "server-only";
import { createHash } from "node:crypto";
import type { DmSystemBlock } from "./contracts.ts";

// Scope the sticky route to a model and campaign. No operation ID, player
// text, API key or raw database identifier in the routing metadata.
export function routerSession(model: string, key: string) {
  return createHash("sha256").update(JSON.stringify(["dm.turn", model, key])).digest("hex");
}

// The third explicit cache boundary used to include the entire changing
// dossier. Freeze a prefix of the public history in eight-row steps (usually
// four turns). Keep the latest rows and private state in order, once, in the
// suffix. A rollover or an owner edit simply produces different bytes.
const HISTORY_STEP = 8;
const join = (blocks: DmSystemBlock[]) => blocks.map(block => block.text).join("\n\n");

export function promptLayers(system: DmSystemBlock[]) {
  const first = system.findIndex(block => block.story);
  if (first === 2 && system[0].cache && system[1].cache) {
    let end = first;
    while (system[end]?.story && system[end].cache) end++;
    if (end > first) {
      const through = first + 1 + Math.floor((end - first - 1) / HISTORY_STEP) * HISTORY_STEP;
      return { stable: [system[0].text, system[1].text, join(system.slice(first, through))],
        volatile: join(system.slice(through)) };
    }
  }
  // Preserve other page layouts, including council and specialist requests.
  const stable = system.filter(block => block.cache).map(block => block.text);
  return { stable: stable.length > 3 ? [...stable.slice(0, 2), stable.slice(2).join("\n\n")] : stable,
    volatile: join(system.filter(block => !block.cache)) };
}
