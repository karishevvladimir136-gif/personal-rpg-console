// ENGINE_2D_3A: every paid call of this stage goes through fal-ledger.mjs with this stage's own ledger, ceiling and guard
// (fal only; FAL_KEY from this process's environment; the licence line on record before a model's first call).
import { configureLedger } from "./fal-ledger.mjs";

export const STAGE_LEDGER = "docs/runs/engine-2d-3a-ledger.json";
configureLedger({ ledger: STAGE_LEDGER, ceiling: 15, guard: 13 });
export * from "./fal-ledger.mjs";
