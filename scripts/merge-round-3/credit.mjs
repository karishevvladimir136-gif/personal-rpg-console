// MERGE_ROUND_3: the OpenRouter credit, read free before the first paid call (GET /api/v1/credits costs nothing). The key
// is read by name from the process's own environment (OPENROUTER_API_KEY, else APP_OPENROUTER_API_KEY) and never printed;
// only the numbers are. Run it in the one process that is allowed the key.
//   node scripts/merge-round-3/credit.mjs
const key = process.env.OPENROUTER_API_KEY || process.env.APP_OPENROUTER_API_KEY;
if (!key) { console.error("no OpenRouter key in this process's environment (OPENROUTER_API_KEY / APP_OPENROUTER_API_KEY)"); process.exit(2); }
const response = await fetch("https://openrouter.ai/api/v1/credits", { headers: { authorization: `Bearer ${key}` } });
const body = await response.json().catch(() => null);
if (!response.ok) { console.error(`credit read failed: HTTP ${response.status} ${JSON.stringify(body?.error?.message ?? null)}`); process.exit(1); }
const total = Number(body?.data?.total_credits ?? NaN), used = Number(body?.data?.total_usage ?? NaN);
console.log(JSON.stringify({ at: new Date().toISOString(), totalCredits: total, totalUsage: Number(used.toFixed(6)), remaining: Number((total - used).toFixed(6)) }));
