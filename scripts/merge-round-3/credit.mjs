// MERGE_ROUND_3: the OpenRouter credit, read free before the first paid call (GET /api/v1/credits costs nothing). The
// host and the key come through the one door (`src/lib/server/anthropic-endpoint.ts`, provider openrouter): the key is
// read there by name and never printed; only the numbers are. Run it in the one process that is allowed the key.
//   node --experimental-transform-types --no-warnings scripts/merge-round-3/credit.mjs
import { anthropicEndpoint } from "../../src/lib/server/anthropic-endpoint.ts";

const door = anthropicEndpoint({ ...process.env, ANTHROPIC_PROVIDER: "openrouter" });
if (!door.apiKey) { console.error(`no ${door.keyName} in this process's environment`); process.exit(2); }
const response = await fetch(`${door.baseUrl}/v1/credits`, { headers: door.headers(door.apiKey) });
const body = await response.json().catch(() => null);
if (!response.ok) { console.error(`credit read failed: HTTP ${response.status} ${JSON.stringify(body?.error?.message ?? null)}`); process.exit(1); }
const total = Number(body?.data?.total_credits ?? NaN), used = Number(body?.data?.total_usage ?? NaN);
console.log(JSON.stringify({ at: new Date().toISOString(), totalCredits: total, totalUsage: Number(used.toFixed(6)), remaining: Number((total - used).toFixed(6)) }));
