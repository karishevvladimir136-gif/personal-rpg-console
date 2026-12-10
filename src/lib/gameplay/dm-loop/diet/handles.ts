// DM_PROMPT_DIET_1 Part D item 6: short handles in place of UUIDs on the page — p for a person or faction, n for a place,
// t for a journal entry, i for an item, s for a storage, e for an encounter (p1, n7, t3). The mapping is constant for the
// campaign: kept in the private fact `handles` (written at the turn's end when it grew), a new record taking the next
// number of its family. The page carries the handles; a call's reference fields (…Ref, …Refs, ref) given a handle are
// resolved to the record's ID by the server before the call runs (the shadow's near-miss repair stays as it was), and a
// tool's answer names known records by their handles.
import type { RuntimeSource } from "../../server-contracts.ts";
import type { JsonObject } from "../../contracts.ts";

/** The private facts `handles_1`, `handles_2` … (a private fact holds at most 6,000 characters): one line a record,
 * «p12 3f2a9c1b7d0e» — the handle and the first twelve hex digits of the record's ID. */
export const HANDLES_KEY = "handles";
export const HANDLES_PREFIX = "handles_";
const CHUNK_CHARS = 5800;
const FAMILIES = [["entities", "p"], ["locations", "n"], ["quests", "t"], ["items", "i"], ["storages", "s"]] as const;
const UUID = /\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b/giu;
const HANDLE = /^[pntise][1-9]\d{0,5}$/u;
const short = (id: string) => id.replace(/-/g, "").slice(0, 12).toLowerCase();
export type Handles = { toHandle: Map<string, string>; toId: Map<string, string>; grew: boolean; stored: Record<string, string>; chunks: string[] };

function storedLines(privateState: JsonObject): [string, string][] {
  const facts = privateState.fact;
  if (!facts || typeof facts !== "object" || Array.isArray(facts)) return [];
  const keys = Object.keys(facts).filter((key) => key.startsWith(HANDLES_PREFIX) && /^\d+$/u.test(key.slice(HANDLES_PREFIX.length)))
    .sort((a, b) => Number(a.slice(HANDLES_PREFIX.length)) - Number(b.slice(HANDLES_PREFIX.length)));
  return keys.flatMap((key) => String((facts as Record<string, unknown>)[key] ?? "").split("\n").map((line) => line.trim().split(" ") as [string, string])
    .filter(([handle, prefix]) => HANDLE.test(handle ?? "") && /^[0-9a-f]{12}$/u.test(prefix ?? "")));
}

type Rows = { id: string; created_at?: string }[];
/** The campaign's handles: the stored ones, then every record without one by its family, oldest first. */
export function handlesOf(source: Pick<RuntimeSource, "snapshot" | "runtime" | "privateState">): Handles {
  const snapshot = source.snapshot as unknown as Record<string, Rows>;
  const families: [Rows, string][] = [...FAMILIES.map(([family, prefix]) => [(snapshot[family] ?? []).filter((row) => (row as { campaign_id?: string }).campaign_id === undefined
    || (row as { campaign_id?: string }).campaign_id === source.snapshot.campaign.id), prefix] as [Rows, string]), [source.runtime.encounters as Rows, "e"]];
  const byShort = new Map<string, string>();
  for (const [rows] of families) for (const row of rows) byShort.set(short(row.id), row.id);
  const lines = storedLines(source.privateState);
  const of: Record<string, string> = {};
  const next: Record<string, number> = {};
  for (const [handle, prefix] of lines) {
    next[handle[0]] = Math.max(next[handle[0]] ?? 0, Number(handle.slice(1)));
    const id = byShort.get(prefix);
    if (id && !of[id]) of[id] = handle;
  }
  const kept = lines.map(([handle, prefix]) => `${handle} ${prefix}`);
  let grew = false;
  for (const [rows, prefix] of families) {
    const fresh = rows.filter((row) => !of[row.id]).sort((a, b) => (a.created_at ?? "").localeCompare(b.created_at ?? "") || a.id.localeCompare(b.id));
    for (const row of fresh) { next[prefix] = (next[prefix] ?? 0) + 1; of[row.id] = `${prefix}${next[prefix]}`; kept.push(`${of[row.id]} ${short(row.id)}`); grew = true; }
  }
  const chunks: string[] = [];
  let chunk = "";
  for (const line of kept) { if (chunk && chunk.length + line.length + 1 > CHUNK_CHARS) { chunks.push(chunk); chunk = ""; } chunk += `${chunk ? "\n" : ""}${line}`; }
  if (chunk) chunks.push(chunk);
  const toHandle = new Map(Object.entries(of));
  return { toHandle, toId: new Map([...toHandle].map(([id, handle]) => [handle, id])), grew, stored: of, chunks };
}
/** The chunks to write: every one whose text differs from the stored fact. */
export function handleWrites(handles: Handles, privateState: JsonObject): { key: string; value: string }[] {
  const facts = (privateState.fact && typeof privateState.fact === "object" && !Array.isArray(privateState.fact) ? privateState.fact : {}) as Record<string, unknown>;
  return handles.chunks.map((value, index) => ({ key: `${HANDLES_PREFIX}${index + 1}`, value })).filter((write) => facts[write.key] !== write.value);
}

/** Every known record's UUID on a page, as its handle (an unknown UUID stays as it is). */
export function withHandles(text: string, handles: Pick<Handles, "toHandle">): string {
  return text.replace(UUID, (id) => handles.toHandle.get(id.toLowerCase()) ?? handles.toHandle.get(id) ?? id);
}
const REF_KEY = /(Ref|Refs)$|^ref$|^refs$|^spotlight$/u;
/** A call's arguments with every handle in a reference field resolved to its record's ID. */
/** A local key made earlier in the turn wins over a handle of the same spelling (`isLocal`). */
export function resolveHandles<T>(value: T, handles: Pick<Handles, "toId">, isLocal: (key: string) => boolean = () => false, key = ""): T {
  if (typeof value === "string") return (REF_KEY.test(key) && HANDLE.test(value) && handles.toId.has(value) && !isLocal(value) ? handles.toId.get(value) : value) as T;
  if (Array.isArray(value)) return value.map((entry) => resolveHandles(entry, handles, isLocal, key)) as T;
  if (value && typeof value === "object") return Object.fromEntries(Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, resolveHandles(v, handles, isLocal, k)])) as T;
  return value;
}
/** The tokens a page saves with handles (estimated: a UUID is about 20 tokens, a handle 2). */
export function handleSavings(text: string, handles: Pick<Handles, "toHandle">): { uuids: number; mapped: number } {
  const all = text.match(UUID) ?? [];
  return { uuids: all.length, mapped: all.filter((id) => handles.toHandle.has(id.toLowerCase()) || handles.toHandle.has(id)).length };
}
