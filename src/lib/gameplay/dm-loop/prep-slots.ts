// PLAY_PACKAGE_1 Part 4: the hidden-layer prep's «never twice at a time» slot. The slot is taken when the prep is
// scheduled, not when Next's after() later begins it — otherwise every read in between (the Game screen's music poll
// reads the play state every few seconds) scheduled one more paid prep (four in a row, $0.79, on 2026-11-29).

export type PrepSlots = ReturnType<typeof createPrepSlots>;

/** MERGE_PLAY_2 a9 (TWO_HANDS_1 «Found» 3: «the hidden-layer prep ran five times at once… $0.95»): the slot above was
 * per module copy, and a Next server loads one copy of a server module per route bundle (the play read, the page, the
 * place routes) — five copies, five slots, five paid preps. The prep's state now lives once per server process, on
 * `globalThis` under a symbol: every copy of this module sees the same slots and the same memory. */
export type PrepProcessState = {
  running: PrepSlots;
  /** Campaign → when its last prep failed or was unreadable (a paid call is not repeated on every poll). */
  failedAt: Map<string, number>;
  /** Campaigns known to have their hidden layer. */
  known: Set<string>;
  /** Campaigns whose first turn already waited for the prep. */
  waited: Set<string>;
  /** Campaigns whose next arc's prep is running. */
  arcRunning: Set<string>;
};
const PROCESS_KEY = Symbol.for("rpg.hiddenLayerPrep.v1");
export function prepProcessState(): PrepProcessState {
  const holder = globalThis as typeof globalThis & { [PROCESS_KEY]?: PrepProcessState };
  return holder[PROCESS_KEY] ??= { running: createPrepSlots(), failedAt: new Map(), known: new Set(), waited: new Set(), arcRunning: new Set() };
}

export function createPrepSlots() {
  const running = new Map<string, Promise<void>>();
  return {
    has: (campaignId: string) => running.has(campaignId),
    get: (campaignId: string) => running.get(campaignId),
    /** Takes the campaign's slot now; `defer` decides when `work` begins (after the response, or at once). The slot
     * is free again when the work ends, failed or not. */
    take(campaignId: string, work: () => Promise<void>, defer: (begin: () => void) => void = (begin) => begin()): Promise<void> {
      let begin!: () => void;
      const job = new Promise<void>((resolve) => { begin = () => { work().then(resolve, resolve); }; })
        .finally(() => { if (running.get(campaignId) === job) running.delete(campaignId); });
      running.set(campaignId, job);
      try { defer(begin); } catch { begin(); }
      return job;
    },
  };
}
