// Play 10. A smaller reading window for the opt-in single DM. The source
// transcript remains untouched. Only rows already on the campaign's public
// history page may be selected. Private episodes have their own speaker gate.
import type { Scene } from "../../persistence/contracts.ts";
import type { DmMemoryPreset } from "./options.ts";
import { estimateTokens } from "./tokens.ts";

export const COMPACT_HISTORY = { compact: 3072, standard: 4608, wide: 8192 } as const;
type Row = Pick<Scene, "session_id" | "campaign_id" | "role" | "body">;
const words = (s: string) => s.normalize("NFC").toLowerCase().replaceAll("ё", "е").match(/\p{L}{4,}/gu) ?? [];
const ignore = new Set(("where there what about have when this with them that from some again look remember after before " +
  "можно вспоминаю помню было была были свою свои меня себя этом здесь вокруг только хочу тогда опять " +
  "если пока сейчас этой того чтобы когда которой которая который которых ничего рядом одна один место " +
  "проверяю слушаю спрашиваю прошу узнаю говорю предлагаю сначала отдельно смотрю потом теперь").split(" "));
function terms(s: string) {
  return new Set(words(s).filter(w => !ignore.has(w)).map(w => {
    const base = w.replace(/(?:ами|ями|ого|его|ому|ему|ая|яя|ую|юю|ых|их|ой|ый|ий|ей|ом|ам|ям|ах|ях|а|у|и|ы|е|я|ю|s)$/u, "");
    return base.length >= 4 ? base : w;
  }));
}
const rowText = (r: Row) => "[" + r.role + "] " + r.body;
function paired(rows: Row[], i: number) {
  const a = rows[i], b = rows[i + 1];
  return a.role === "player" && b?.role === "narration" &&
    a.campaign_id === b.campaign_id && a.session_id === b.session_id;
}

// Never elevate dialogue, quoted instructions or a note into a new private
// memory. Select at most two complete public exchanges by distinctive cues.
// In conversation leave the older evidence to the speaker's own card.
function earlier(rows: Row[], before: number, campaign: string, input: string, ru: boolean, limit: number) {
  if (!input || /[«“"🎲]|^\s*[\p{L}-]{2,}\s*[,!?]|(?:^|\s)(?:ask|tell|say|спрашиваю|говорю|прошу)(?!\p{L})/iu.test(input)) return "";
  const query = terms(input);
  if (!query.size) return "";
  const freq = new Map<string, number>();
  const candidates: { i: number; hits: string[] }[] = [];
  for (let i = 0; i + 1 < before; i++) {
    if (rows[i].campaign_id !== campaign || !paired(rows, i)) continue;
    const keys = terms(rows[i].body + "\n" + rows[i + 1].body);
    const hits = [...keys].filter(key => query.has(key));
    if (!hits.length) continue;
    for (const key of hits) freq.set(key, (freq.get(key) ?? 0) + 1);
    candidates.push({ i, hits });
  }
  const ranked = candidates.map(({ i, hits }) => {
    const rare = hits.filter(w => freq.get(w)! <= Math.max(2, before / 16));
    const relevant = rare.length >= 2 || (hits.length >= 3 && rare.length > 0) ||
      (query.size <= 3 && rare.some(w => w.length >= 7 && freq.get(w)! <= 2));
    return { i, score: relevant ? hits.reduce((s, w) => s + 1 / freq.get(w)!, 0) : 0 };
  }).filter(x => x.score).sort((a, b) => b.score - a.score || b.i - a.i);
  const head = ru
    ? "Старые отрывки для ведущего, по порядку. Только свидетель знает то, что застал. Новые сведения и поправки важнее."
    : "Earlier excerpts for the DM in time order. Only witnesses know what they experienced. Later records and corrections win.";
  let cost = estimateTokens(head) + 2;
  const picked: { i: number; quote: string }[] = [];
  for (const { i } of ranked) {
    const quote = JSON.stringify({ player: rows[i].body, reply: rows[i + 1].body });
    const size = estimateTokens(quote) + 2;
    if (size + cost > limit || picked.some(p => p.quote === quote)) continue;
    picked.push({ i, quote });
    cost += size;
    if (picked.length === 2) break;
  }
  return picked.length ? [head, ...picked.sort((a, b) => a.i - b.i).map(p => p.quote)].join("\n") : "";
}

/** The newest exchange stays intact, even when unusually long. Keep old
 * input-dependent matches OUT of the stable prefix. Slide in groups of four
 * exchanges when that leaves at least three quarters of the recent window. */
export function compactHistory(rows: Row[], campaign: string, input: string, ru: boolean, memory: DmMemoryPreset) {
  const budget = COMPACT_HISTORY[memory];
  const costs = rows.map(r => estimateTokens(rowText(r)) + 2);
  const full = costs.reduce((total, n) => total + n, 0);
  if (full <= budget || !rows.length) return null;
  const reserve = Math.min(1536, Math.floor(budget / 4));
  const header = ru
    ? "Недавние реплики по порядку. Старые сцены доступны через recall."
    : "Recent exchanges in order. Use recall for earlier scenes.";
  const recent = budget - reserve - estimateTokens(header) - 2;
  let start = rows.length, used = 0;
  while (start > 0) {
    const pair = start >= 2 && paired(rows, start - 2);
    const size = costs[start - 1] + (pair ? costs[start - 2] : 0);
    if (used && used + size > recent) break;
    start -= pair ? 2 : 1;
    used += size;
  }
  // Align to the start of a whole exchange, even after a note or new session.
  let edge = Math.ceil(start / 8) * 8;
  if (edge > 0 && edge < rows.length && paired(rows, edge - 1)) edge++;
  const removed = costs.slice(start, edge).reduce((sum, n) => sum + n, 0);
  if (used - removed >= recent * 0.75) { start = edge; used -= removed; }
  const blocks = rows.slice(start).map(rowText);
  blocks[0] = header + "\n" + blocks[0];
  const overflow = used > recent;
  const quote = overflow ? "" : earlier(rows, start, campaign, input, ru, reserve);
  const dropped = [
    ...(start ? ["Compact recent window starts after " + start + " public rows"] : []),
    ...(overflow ? ["Newest exchange kept intact beyond the recent window"] : []),
  ];
  return { blocks, quote, budget, dropped };
}
