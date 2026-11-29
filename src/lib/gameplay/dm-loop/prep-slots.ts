// PLAY_PACKAGE_1 Part 4: the hidden-layer prep's «never twice at a time» slot. The slot is taken when the prep is
// scheduled, not when Next's after() later begins it — otherwise every read in between (the Game screen's music poll
// reads the play state every few seconds) scheduled one more paid prep (four in a row, $0.79, on 2026-11-29).

export type PrepSlots = ReturnType<typeof createPrepSlots>;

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
