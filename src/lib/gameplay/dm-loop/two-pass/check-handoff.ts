// A terminal player check can carry the writer's private notes in the same response.
// Only the writer schema advertises it. The normal ask_check executor sees exactly its old arguments.
import type { DmMessage, DmToolCall } from "../../../server/dm/model/contracts.ts";
import type { DmSchema, DmToolDefinition } from "../../../server/dm/model/schema-compiler.ts";
import type { DmLoopReceipt } from "../contracts.ts";

const fields = {
  changes: "Time and changes not already on receipts, including promises, places and scene details.",
  people: "New people and what each learned or did.",
  intentions: "Private motives and offscreen plans. Never put these in the check's public reason.",
};
const maxChars = 800;
type Handoff = Record<keyof typeof fields, string>;
type Assistant = Extract<DmMessage, { role: "assistant" }>;
type PrivateRound = Assistant & { pendingCheckNotes?: Handoff };

export function writerDefinition(tool: DmToolDefinition): DmToolDefinition {
  if (tool.name !== "ask_check") return tool;
  const privateHandoff: DmSchema = {
    type: "object", optional: true,
    description: "Private ledger for the bookkeeper, in the campaign language. Fill every field, writing none where empty. No commands, markup or check result.",
    properties: Object.fromEntries(Object.entries(fields).map(([key, description]) =>
      [key, { type: "string", minLength: 1, maxLength: maxChars, description } satisfies DmSchema])),
  };
  return { ...tool, parameters: { type: "object", properties: { ...tool.parameters.properties, privateHandoff } } };
}

function notesOf(value: unknown): Handoff | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const data = value as Record<string, unknown>;
  if (Object.keys(data).length !== Object.keys(fields).length) return null;
  const notes: Handoff = { changes: "", people: "", intentions: "" };
  for (const key of Object.keys(fields) as (keyof Handoff)[]) {
    const line = data[key];
    if (typeof line !== "string" || !line.trim() || line.length > maxChars || /[<>\p{Cc}\p{Cs}]/u.test(line)) return null;
    notes[key] = line.trim();
  }
  return notes;
}

/** Never put the field in a tool call, a provider-native replay or a receipt. Retain only validated data on
 * the server-private checkpoint message until its call has an accepted receipt, even across a resume. */
export function protectCheckRound(message: Assistant, completeWriterRound: boolean): PrivateRound {
  let redacted = false;
  let pending: Handoff | null = null;
  const toolCalls = message.toolCalls.map((call): DmToolCall => {
    let args: Record<string, unknown>;
    try { args = JSON.parse(call.arguments); } catch {
      if (call.name !== "ask_check" && !call.arguments.includes("privateHandoff")) return call;
      redacted = true;
      return { ...call, arguments: "{}" };
    }
    if (!args || typeof args !== "object" || !Object.hasOwn(args, "privateHandoff")) return call;
    const { privateHandoff, ...mechanics } = args;
    redacted = true;
    if (completeWriterRound && call.name === "ask_check" && message.toolCalls.length === 1) pending = notesOf(privateHandoff);
    return { ...call, arguments: JSON.stringify(mechanics) };
  });
  if (!redacted) return message;
  // Signed native blocks cannot be edited. Use the provider's neutral continuation on malformed/rejected calls.
  return { role: "assistant", text: message.text, native: null, toolCalls, ...(pending ? { pendingCheckNotes: pending } : {}) };
}

export function forReplay(message: PrivateRound): Assistant {
  const { role, text, toolCalls, native } = message;
  return { role, text, toolCalls, native };
}

/** The accepted check only. Neither an earlier refused ask nor an unrelated tool can supply the brief. */
export function acceptedCheckNotes(messages: readonly DmMessage[], receipts: readonly DmLoopReceipt[]): string | null {
  const last = messages.findLast((m) => m.role === "assistant") as PrivateRound | undefined;
  if (!last || last.toolCalls.length !== 1 || last.toolCalls[0].name !== "ask_check") return null;
  const notes = notesOf(last.pendingCheckNotes);
  if (!notes || !receipts.some((r) => r.call.name === "ask_check" && r.call.id === last.toolCalls[0].id && r.result.ok)) return null;
  return "Private observations only. Receipts govern mechanics. The check is pending. Keep intentions private.\n" + JSON.stringify(notes);
}
