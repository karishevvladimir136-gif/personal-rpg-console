// FIX_S4 item 11o (docs/stages/FIX_S4_TABLE.md): no tool invocation, tag or internal label reaches the player's screen.
// Astra (B): «visible presentation leaks: a raw `recall` invocation…» — the writer once wrote a tool call as text
// (`<invoke name="recall">…</invoke>`) and it streamed into the story, the paused card's told text and the saved
// narration. The DM's text deltas pass through one gate before anything reads them: a tool-call block is dropped whole
// (opening tag to its closing tag), a backticked tool name loses its backticks. Coin codes in the chips are receipt-text's
// part (`coinCodeWords`). Pure: no server imports.
import type { DmModelEvent } from "../../server/dm/model/contracts.ts";

/** The blocks a model may write as text when it means a tool call; each is dropped from its opening to its closing tag. */
const BLOCKS = ["function_calls", "invoke", "antml:invoke", "antml:function_calls", "tool_use", "tool_call"] as const;
const OPENERS = BLOCKS.map((name) => `<${name}`);
const TOOL_NAMES = ["recall", "world_page", "roll", "query_state", "note_world", "note_character", "upsert_character", "upsert_place", "advance_time", "move_party", "finish_turn", "money", "item", "quest", "resource", "rest", "combat"];
const BACKTICKED = new RegExp("`(" + TOOL_NAMES.join("|") + ")(\\([^`]*\\))?`", "g");

/** The final text without tool-call markup (whole blocks, an unclosed one to the end) and without backticked tool names. */
export function stripToolMarkup(text: string): string {
  let out = text;
  for (const name of BLOCKS) {
    const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    out = out.replace(new RegExp(`<${escaped}\\b[\\s\\S]*?</${escaped}>`, "g"), "").replace(new RegExp(`<${escaped}\\b[\\s\\S]*$`), "");
  }
  out = out.replace(/<\/?parameter\b[^>]*>/g, "").replace(BACKTICKED, "$1");
  return out === text ? text : out.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").replace(/^\s+(?=\S)/, (lead) => (lead.includes("\n") ? "" : lead));
}

/** A streaming gate with the same effect: what may be shown now; a possible opening tag is held until it is known. */
export function createMarkupGate() {
  let pending = "";
  let dropping: string | null = null;
  return {
    push(delta: string): string {
      pending += delta;
      let shown = "";
      for (;;) {
        if (dropping) {
          const close = `</${dropping}>`;
          const at = pending.indexOf(close);
          if (at < 0) { pending = pending.slice(Math.max(0, pending.length - close.length)); return shown; }
          pending = pending.slice(at + close.length);
          dropping = null;
          continue;
        }
        const lt = pending.indexOf("<");
        if (lt < 0) { shown += pending; pending = ""; return shown; }
        shown += pending.slice(0, lt);
        pending = pending.slice(lt);
        const opener = OPENERS.find((tag) => pending.startsWith(tag) && /[\s>/]/.test(pending.charAt(tag.length) || " ") && pending.length > tag.length);
        if (opener) { dropping = opener.slice(1); pending = pending.slice(opener.length); continue; }
        // Could still become an opener: hold it until more text comes.
        if (OPENERS.some((tag) => tag.startsWith(pending) || (pending.startsWith(tag) && pending.length === tag.length))) return shown;
        shown += "<";
        pending = pending.slice(1);
      }
    },
    flush(): string {
      const out = dropping ? "" : pending;
      pending = "";
      dropping = null;
      return out;
    },
  };
}

// Play 9: after a refused action the model printed this direction verbatim
// above the story. Hold only a possible exact line. Ordinary clarifications,
// dialogue, quoted mentions and even one-character differences stay intact.
const SCENE_DIRECTION = "Уточнение для сцены: доступ, согласие или принадлежность ещё не подтверждены. Не повторяй отклонённое действие без нового основания. Сыграй положение как есть, до выбора игрока.";

function sceneDirectionGate() {
  let pending = "", matched = 0, start = true, skipped = false;
  return {
    push(text: string) {
      let out = "";
      for (const ch of text) {
        if (skipped && /\s/u.test(ch)) continue;
        skipped = false;
        if (start) {
          pending += ch;
          if (ch === "\n" && matched === SCENE_DIRECTION.length) {
            matched = 0;
            skipped = true;
            pending = "";
            continue;
          }
          if (ch === SCENE_DIRECTION[matched]) { matched++; continue; }
          if ((matched === 0 || matched === SCENE_DIRECTION.length) && /[ \t\r]/u.test(ch)) continue;
          matched = 0;
          out += pending;
          pending = "";
        } else out += ch;
        start = ch === "\n";
      }
      return out;
    },
    flush() {
      const tail = matched === SCENE_DIRECTION.length ? "" : pending;
      matched = 0;
      pending = "";
      start = true;
      skipped = false;
      return tail;
    },
  };
}

/** The model's stream with every text delta through the gate (one gate a request; the held tail flushed before the stop). */
export async function* presentable(stream: AsyncIterable<DmModelEvent>): AsyncGenerator<DmModelEvent> {
  const gate = createMarkupGate();
  const direction = sceneDirectionGate();
  const finish = () => direction.push(gate.flush()) + direction.flush();
  for await (const event of stream) {
    if (event.type === "text_delta") {
      const text = direction.push(gate.push(event.text).replace(BACKTICKED, "$1"));
      if (text) yield { ...event, text };
      continue;
    }
    if (event.type === "usage") { yield event; continue; }
    const held = finish();
    if (held) yield { type: "text_delta", text: held } as DmModelEvent;
    yield event;
  }
  const held = finish();
  if (held) yield { type: "text_delta", text: held } as DmModelEvent;
}

/** MERGE_PLAY_2 a4 (the player: «The out-of-game note after the natural 1 was redundant… A plain restatement in brackets,
 * plus "it was in the paragraph about the lamp", pulled me out of the scene. Trust the prose.»): the cheap guard behind
 * the rule. The roll check has already made sure every roll is told in the story, so a closing out-of-game aside that
 * restates a roll's outcome «plainly» says nothing new: it is dropped from the saved narration. Only at the very end
 * (the chips' places in the text stay true), only an aside that names a roll's outcome AND says it is a restatement —
 * a reroll offer, a rule flagged, a question to the player stay. */
const LAST_ASIDE = /(?:^|\n)([ \t]*[([][ \t]*(?:out of game|ooc|out-of-game|вне игры)[ \t]*[:—–-][^\n]*)$/i;
const OUTCOME = /natural (?:1|one|20)|nat(?:ural)? ?1\b|\b(?:fail(?:ed|ure)?|miss(?:ed)?|succe(?:ss|eded))\b|натуральн|единиц|провал|неудач|не вышло|получилось/i;
const RESTATED = /said plainly|here it is|to be clear|in plain words|plainly|in the paragraph|as (?:told|said) above|already told|сказано прямо|говорю прямо|прямо говоря|для ясности|в абзаце|уже сказано|выше сказано/i;
export function dropRestatedRollAside(text: string): string {
  let out = text.trimEnd();
  for (;;) {
    const match = LAST_ASIDE.exec(out);
    if (!match || !OUTCOME.test(match[1]) || !RESTATED.test(match[1])) break;
    const before = out.slice(0, match.index).trimEnd();
    if (!before) break; // never the whole narration
    out = before;
  }
  return out === text.trimEnd() ? text : out;
}
