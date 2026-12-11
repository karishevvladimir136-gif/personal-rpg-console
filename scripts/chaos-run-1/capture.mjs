// CHAOS_RUN_1 Part 0 item 5: what the DM saw, per call — loaded into the paying app process after the stage's door
// (scripts/engine/merge-play-2-door.mjs) and only there. It changes nothing: it reads the body of every request to
// OpenRouter's Messages door (the app's own door helper names the host) and appends one JSON line to
// CHAOS_RUN_1_CAPTURE (a file outside the repo): when, which pass (the writer — its tools hold `ask_check` or none of
// the bookkeeper's; the bookkeeper — its tools hold `finish_turn`; else another job: a digest, a seed, a sheet), the
// facts table and the «this turn» card exactly as they stand on the page, the page's size in characters, and the
// tool names' count. The call then goes on through the door unchanged. No key is read or written here.
import { appendFileSync } from "node:fs";
import { anthropicDoorOf } from "../../src/lib/server/anthropic-endpoint.ts";

const FILE = process.env.CHAOS_RUN_1_CAPTURE;
if (!FILE) throw new Error("CHAOS_RUN_1_CAPTURE is not set");
const FACTS = ["Facts of the table (from the records; a line of yours that contradicts them is wrong):", "Факты стола (из записей; твоя строка, которая им противоречит, — ошибка):"];
const CARD = ["This turn:\n", "Этот ход:\n"];
const inner = globalThis.fetch;

/** Every text of the request in order: the system blocks, then each message's text parts. */
function texts(body) {
  const out = [];
  const take = (value) => { if (typeof value === "string") out.push(value); else if (Array.isArray(value)) for (const part of value) if (part && typeof part.text === "string") out.push(part.text); };
  take(body.system);
  for (const message of body.messages ?? []) take(message.content);
  return out;
}
/** The block that starts at `head` and runs to the next blank line (or the text's end); the last one on the page. */
function blockOf(all, heads) {
  for (let index = all.length - 1; index >= 0; index--) {
    const text = all[index];
    for (const head of heads) {
      const at = text.lastIndexOf(head);
      if (at < 0) continue;
      const end = text.indexOf("\n\n", at + head.length);
      return text.slice(at, end < 0 ? undefined : end).trim();
    }
  }
  return null;
}

globalThis.fetch = async function captured(input, init = {}) {
  try {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const method = (init.method ?? (typeof input === "object" && "method" in input ? input.method : "GET")).toUpperCase();
    if (anthropicDoorOf(url.href)?.provider === "openrouter" && url.pathname.endsWith("/messages") && method === "POST" && init.body) {
      const body = JSON.parse(typeof init.body === "string" ? init.body : new TextDecoder().decode(init.body));
      const tools = (body.tools ?? []).map((tool) => tool.name).filter(Boolean);
      const role = tools.includes("finish_turn") ? "bookkeeper" : tools.includes("ask_check") || (tools.length && !tools.includes("finish_turn") && tools.includes("roll")) ? "writer" : tools.length ? "tools" : "plain";
      const all = texts(body);
      appendFileSync(FILE, JSON.stringify({ at: new Date().toISOString(), role, model: body.model ?? null, effort: body.output_config?.effort ?? null, maxTokens: body.max_tokens ?? null,
        stream: !!body.stream, tools: tools.length, toolNames: role === "writer" ? tools : undefined, systemChars: texts({ system: body.system }).join("").length,
        pageChars: all.join("").length, messages: (body.messages ?? []).length, facts: blockOf(all, FACTS), card: blockOf(all, CARD) }) + "\n");
    }
  } catch { /* capture never stands in the call's way */ }
  return inner(input, init);
};
