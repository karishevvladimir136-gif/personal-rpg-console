import type { EndSessionInput, MemorySnapshot } from "./contracts.ts";

// MERGE_ROUND_4 item 9 (CHAOS_RUN_1, Reading 4 item 10): «End the session» was pressed twice during an active fight;
// the route closed the session anyway, the banner came down mid-fight and nothing changed. Now the end is refused
// while a fight is on record, in one plain line in the campaign's language; the session-end card waits for the digest
// (never a «pending» recap) and «Start the next session» waits with it. Pure: the route's path and the tests share it.

/** The refusal's line, by the campaign's language. */
export const MID_FIGHT_LINE = {
  en: "End the fight or leave it first: a session cannot end mid-fight.",
  ru: "Сначала закончи бой или выйди из него: сессия не заканчивается посреди боя.",
} as const;

/** The end was refused before anything was written: `line` is the plain sentence the player reads. */
export class SessionEndRefused extends Error {
  readonly code = "fight_active";
  readonly line: string;
  constructor(line: string) {
    super("fight_active");
    this.name = "SessionEndRefused";
    this.line = line;
  }
}

/** A fight is on: an encounter on record with status «active». */
export const fightActive = (encounters: readonly { status: string }[]) => encounters.some((row) => row.status === "active");

export type SessionEndDeps = {
  /** The campaign's encounters on the request's timeline (the play projection's). */
  encounters: () => Promise<readonly { status: string }[]>;
  /** The campaign's language; read only to word a refusal. */
  language: () => Promise<string | null | undefined>;
  /** The memory boundary's write (rpg_memory «end»). */
  end: (input: EndSessionInput) => Promise<MemorySnapshot>;
};

/** «End the session» unless a fight is on (src/lib/server/memory/service.ts and the tests). */
export async function endSessionOutsideFight(input: EndSessionInput, deps: SessionEndDeps): Promise<MemorySnapshot> {
  if (fightActive(await deps.encounters()))
    throw new SessionEndRefused(MID_FIGHT_LINE[(await deps.language()) === "ru" ? "ru" : "en"]);
  return deps.end(input);
}

export type DigestState = "running" | "done" | "failed" | "skipped";
export type SessionEndShows = "end" | "waiting" | "failed" | "recap";

/** What the session-end card shows. `digest`: undefined — not asked yet; null — asked, and the server knows of no
 * digest of this session (never started, or lost to a restart). The recap only once the records carry it; «failed»
 * when the digest failed or was skipped or none is on record (said plainly, with «Try again»); otherwise «waiting»
 * (running, or done before the records refreshed) — and «Start the next session» waits too. */
export function sessionEndShows(closed: boolean, recap: string | null | undefined, digest: { state: DigestState } | null | undefined): SessionEndShows {
  if (!closed) return "end";
  if (recap?.trim()) return "recap";
  if (digest === undefined || digest?.state === "running" || digest?.state === "done") return "waiting";
  return "failed";
}
