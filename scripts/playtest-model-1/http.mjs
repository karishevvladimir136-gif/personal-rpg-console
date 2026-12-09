// PLAYTEST_MODEL_1: the sandbox app over HTTP, the way the browser talks to it (scripts/sandbox-proof.mjs's pattern): the
// trusted local owner on loopback, a cookie jar, JSON bodies with the page's own origin. No key is read here.
export const BASE = `http://127.0.0.1:${process.env.RPG_SANDBOX_APP_PORT || 3100}`;
const jar = new Map();

/** One request: GET without a body, POST (or the given method) with a JSON body. Throws on a non-200 with the reply's head. */
export async function call(path, payload, { method, timeoutMs = 600_000, allow = [] } = {}) {
  const headers = { cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") };
  if (payload !== undefined) Object.assign(headers, { "content-type": "application/json", origin: BASE });
  const response = await fetch(BASE + path, { method: method ?? (payload === undefined ? "GET" : "POST"), headers,
    body: payload === undefined ? undefined : JSON.stringify(payload), redirect: "manual", signal: AbortSignal.timeout(timeoutMs) });
  for (const cookie of response.headers.getSetCookie()) {
    const pair = cookie.split(";")[0], split = pair.indexOf("=");
    if (pair.slice(split + 1)) jar.set(pair.slice(0, split), pair.slice(split + 1)); else jar.delete(pair.slice(0, split));
  }
  const text = await response.text();
  if (response.status !== 200 && !allow.includes(response.status))
    throw Object.assign(new Error(`${method ?? (payload === undefined ? "GET" : "POST")} ${path}: HTTP ${response.status} ${text.slice(0, 400)}`), { status: response.status, body: text });
  try { return { status: response.status, ...JSON.parse(text) }; } catch { return { status: response.status, text }; }
}

/** The first page signs the trusted local owner in. MERGE_ROUND_3 decision 11: a rebuild at $0 may run on the stand-in. */
export async function signIn({ allowStandIn = false } = {}) {
  const health = await fetch(`${BASE}/api/local-launch/health`).then((r) => r.json()).catch(() => null);
  if (health?.trustedLocalOwner !== true) throw new Error(`the sandbox app is not running at ${BASE}`);
  if (health.standIn && !allowStandIn) throw new Error("the sandbox app is on the stand-in DM; this run needs the real one");
  await fetch(`${BASE}/campaigns`, { redirect: "manual" }).then(async (r) => {
    for (const cookie of r.headers.getSetCookie()) { const pair = cookie.split(";")[0], split = pair.indexOf("="); jar.set(pair.slice(0, split), pair.slice(split + 1)); }
  }).catch(() => {});
  return health;
}
