// In this single-user server the existing batch map covers the drawing phase.
// Serialize the earlier read-check-reserve phase too, including failed or declined quotes.
export function openingReservation() {
  const pending = new Map<string, Promise<void>>();
  return async function reserve<T>(id: string, check: () => Promise<T>): Promise<T> {
    const prior = pending.get(id);
    let unlock!: () => void;
    const current = new Promise<void>((resolve) => { unlock = resolve; });
    pending.set(id, current);
    try {
      if (prior) await prior;
      return await check();
    } finally {
      if (pending.get(id) === current) pending.delete(id);
      unlock();
    }
  };
}
