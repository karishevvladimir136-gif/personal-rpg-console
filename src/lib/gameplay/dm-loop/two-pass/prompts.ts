// Prompts of the writer + bookkeeper runtime (polish 3 §2, after the bake-off of
// docs/stages/DM_ARCH.md): the writer's layers come from buildDmLoopContext with the
// writer role (the same voice slot, doctrine, style, approved cards and append-only
// history as the loop); the bookkeeper gets its own cached role layer, the dossier's
// three layers (living, tail, now) and a brief with this turn's narration and ledger.
import type { DmSystemBlock } from "../../../server/dm/model/contracts.ts";
import { stripToolMarkup } from "../presentation.ts";
import type { DmLoopReceipt } from "../contracts.ts";
import { craftCardsBlock, type DmLoopContext } from "../context.ts";
import { cardForRole, selectCraftCards } from "../../dm-craft-context.ts";
import { bookkeeperRoleText, LEDGER_CLOSE, LEDGER_OPEN } from "../roles.ts";

export { LEDGER_OPEN, LEDGER_CLOSE } from "../roles.ts";

/** The bookkeeper's conversation starts with this marker in the transcript
 * (the checkpoint has one transcript; the marker tells the phases apart on a resume). */
export const BOOKKEEPER_MARKER = "Bookkeeping brief for this turn.";

/** The ledger's budget in characters (the bake-off measured 1 200–1 400; a runaway ledger is clipped). */
export const LEDGER_MAX_CHARS = 6000;

/** The writer's system layers: the context built with the writer role (`buildDmLoopContext(source, input, { role: "writer" })`). */
export function writerSystem(context: DmLoopContext): DmSystemBlock[] {
  return context.system;
}

/** The bookkeeper's system layers: its role (cached for an hour), then the dossier's
 * living part (cached), the session tail and «now» — no canon, no history: this turn's
 * narration is its history, which keeps the prompt small and cache-stable. Polish 3 §7:
 * its own craft cards (the bookkeeper's and the shared ones), selected on the narration
 * and the ledger, travel in its tail. */
export function bookkeeperSystem(context: DmLoopContext, language: "Russian" | "English", text: { narration: string; ledger: string } = { narration: "", ledger: "" }, names?: readonly string[]): DmSystemBlock[] {
  const role = `${bookkeeperRoleText(names)}\n\nCampaign language: ${language}. Names, item names, place names, currencies and notes are written in ${language}, in the campaign's spelling; the player's chips are built from your records.`;
  const cards = bookkeeperCards(context, text);
  return [
    { text: role, cache: true, ttl: "1h" },
    { text: context.parts.living, cache: true, ttl: "5m" },
    // DM_PROMPT_DIET_1 item 4: the fold's line when the diet keeps the history by scenes.
    { text: [context.parts.tailBase, craftCardsBlock(cards), context.diet?.bookkeeperLines ?? ""].filter(Boolean).join("\n\n"), cache: false },
    { text: context.parts.now, cache: false },
  ];
}

/** The bookkeeper's cards: the library's bookkeeper and shared cards whose triggers occur in the narration or the ledger, at most two. */
export function bookkeeperCards(context: DmLoopContext, text: { narration: string; ledger: string }) {
  const eligible = context.craft.library.filter((card) => cardForRole(card.role, "bookkeeper"));
  return selectCraftCards(eligible, `${text.narration}\n${text.ledger}`);
}

/** Consume all complete and incomplete ledger blocks with the same parser for
 * streaming and persistence. Never insert prose separators into a split tag. */
export function createLedgerGate() {
  let pending = "", depth = 0, raw = "", found = false;
  const keep = (part: string) => {
    if (depth === 0) return part;
    raw += part;
    return "";
  };
  return {
    push(delta: string): string {
      const text = pending + delta;
      pending = "";
      let out = "", start = 0;
      for (;;) {
        const at = text.indexOf("<", start);
        if (at < 0) return out + keep(text.slice(start));
        out += keep(text.slice(start, at));
        // Only fold the short ASCII tag. Unicode case conversion of the prose
        // can change its length, so indices in a lowercased copy are unsafe.
        const tag = text.slice(at, at + LEDGER_CLOSE.length).toLowerCase();
        if (tag.startsWith(LEDGER_OPEN)) {
          if (depth++ === 0 && found) raw += "\n";
          found = true;
          start = at + LEDGER_OPEN.length;
        } else if (tag === LEDGER_CLOSE) {
          depth = Math.max(0, depth - 1);
          start = at + LEDGER_CLOSE.length;
        } else if (LEDGER_OPEN.startsWith(tag) || LEDGER_CLOSE.startsWith(tag)) {
          pending = text.slice(at);
          return out;
        } else {
          out += keep("<");
          start = at + 1;
        }
      }
    },
    /** Only flush when the writer is finished, never on a request or tool boundary. */
    flush(): string {
      const tail = pending;
      pending = "";
      return keep(tail);
    },
    get closed() { return depth > 0; },
    result(visible: string) {
      const value = raw.trim();
      const clipped = value.length > LEDGER_MAX_CHARS;
      const ledger = clipped ? `${value.slice(0, LEDGER_MAX_CHARS).trimEnd()}\n[… the ledger was longer than the budget and was clipped here …]` : value;
      return { narration: stripToolMarkup(visible).trim(), ledger, found, clipped };
    },
  };
}

export function splitLedger(text: string) {
  const gate = createLedgerGate();
  return gate.result(gate.push(text) + gate.flush());
}

/** The bookkeeper's first user message: the player's input, the canon
 * narration, the writer's ledger and the rolls of this turn. */
export function bookkeeperBrief(args: { playerInput: string; narration: string; ledger: string; found: boolean;
  rolls: DmLoopReceipt[]; checks: { id: string; total: number; success: boolean | null; dice: number[] }[] }): string {
  const rolls = args.rolls.map((receipt) => {
    if (!receipt.result.ok) return `- ${JSON.stringify(receipt.call.arguments)} → rejected: ${receipt.result.reason}`;
    const value = receipt.result.value as Record<string, unknown>;
    const check = args.checks.find((row) => row.id === value.checkId);
    // Fix run A6: a roll with its damage already changed the target's hit points — the brief says so, or the
    // bookkeeper records the same wound a second time (the stage A probe: Opus + Sonnet).
    const damage = value.damage && typeof value.damage === "object" ? value.damage as Record<string, unknown> : null;
    const applied = damage?.applied && typeof damage.applied === "object" ? damage.applied as Record<string, unknown> : null;
    const damageText = !damage ? "" : damage.hit !== true ? "; damage: a miss, nothing to record"
      : applied ? `; damage ${String(damage.total)} ALREADY APPLIED: ${String(applied.target)} ${String(applied.before)} → ${String(applied.after)}/${String(applied.max)} (do not record this damage again)`
      : damage.pending === true ? `; damage ${String(damage.total)} to ${String(damage.target ?? "the target")} KEPT BY THE SERVER (no hit points on record yet): give their full hit points from the stat block and the server subtracts it — never record this damage yourself`
      : `; damage ${String(damage.total)} to ${String(damage.target ?? "the target")} NOT applied (no hit points on record): record it with resource`;
    // Fix S3-pre 1: an attack in the open fight was resolved on the battlefield — HP, log and the action already done.
    const fight = value.resolvedBy === "fight" ? `; RESOLVED IN THE FIGHT by the server: ${receipt.result.summary.replace(/\s*Narrate it\.$/, "")} (hit points, the fight's log and the attacker's action already recorded: no combat attack, hp or log for it)${value.openedFight === true ? "; this attack OPENED THE FIGHT: complete it with combat start (placements, initiative, the stat blocks' full hit points — the server subtracts the opening damage), never roll it again" : ""}` : "";
    return `- ${String(value.reason ?? "")}: ${String(value.actor ?? "")}, ${value.visibility === "player" ? "shown to the player" : "private"}` +
      `${check ? `, dice ${check.dice.join("+")} total ${check.total}${check.success === null ? "" : check.success ? ", success" : ", failure"}` : ""}${damageText}${fight}`;
  });
  return [BOOKKEEPER_MARKER,
    `Player: ${args.playerInput}`,
    `Narration (canon, as the player saw it):\n${args.narration}`,
    args.found ? `Writer's ledger (private):\n${args.ledger || "(empty)"}` : "Writer's ledger: none was written — record from the narration alone.",
    `Rolls this turn: ${rolls.length ? `\n${rolls.join("\n")}` : "none"}`,
    "Make every record the narration and the ledger call for, in as few messages as possible, and finish with finish_turn in the same message as the time call.",
  ].join("\n\n");
}

/** Polish 3 §3: the message that sends rejected record calls back for one retry, with the server's reasons. */
export function rejectedCallsMessage(rejected: { name: string; reason: string }[]): string {
  return `The server rejected ${rejected.length === 1 ? "one call" : `${rejected.length} calls`} of your last message. Fix each as the reason says and resend them in your next message (then finish_turn again):\n` +
    rejected.map((row) => `- ${row.name}: ${row.reason}`).join("\n");
}
