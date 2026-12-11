// CHAOS_RUN_1 Part 0 item 1: the paying app process on the isolated sandbox. The database is the sandbox's own (started
// by `node scripts/sandbox-start.mjs --no-app`, fresh volumes, no .env.local); the app is the production build of this
// checkout (`pnpm build`, run before with every APP_* and *_KEY removed) served by `next start` on 127.0.0.1:3100.
// This is the one process that is given a key: the OpenRouter key, read here by name from APP_OPENROUTER_API_KEY and
// handed to the app under the door's own key name, never printed or written. The app's environment is the sandbox
// launcher's allowlist (`appEnvironment`), so no APP_* name and no other key reaches it. Two preloads go into the app:
//   • scripts/engine/merge-play-2-door.mjs — every Anthropic request through OpenRouter pinned to Anthropic
//     (`provider: { order: ["anthropic"], allow_fallbacks: false }`), any other paid door refused, a ledger line a call,
//     the guard (no new paid call once the ledger reaches it), a 402 stops every later call;
//   • scripts/chaos-run-1/capture.mjs — the facts table and the «this turn» card as the DM saw them, per call.
//   node scripts/chaos-run-1/app.mjs start --ledger <file> --guard <usd> --capture <file>
//   node scripts/chaos-run-1/app.mjs start --keyless      (screenshots after the run: no key, no door, every paid key empty)
//   node scripts/chaos-run-1/app.mjs stop
import { spawn } from "node:child_process";
import { existsSync, openSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { appEnvironment, parseDotEnv } from "../sandbox-start.mjs";

const root = fileURLToPath(new URL("../../", import.meta.url));
const sandbox = join(root, ".sandbox");
const PORT = Number(process.env.RPG_SANDBOX_APP_PORT || 3100);
const args = process.argv.slice(2);
const opt = (name, fallback = null) => (args.includes(name) ? args[args.indexOf(name) + 1] : fallback);
const pidFile = join(sandbox, "chaos-app.pid");
const health = () => fetch(`http://127.0.0.1:${PORT}/api/local-launch/health`, { signal: AbortSignal.timeout(3000) }).then((r) => r.json()).catch(() => null);

if (args[0] === "stop") {
  const pid = existsSync(pidFile) ? Number(readFileSync(pidFile, "utf8")) : 0;
  if (pid) { try { process.kill(-pid, "SIGTERM"); } catch { /* gone */ } rmSync(pidFile, { force: true }); }
  for (let i = 0; i < 40 && (await health()); i++) await new Promise((done) => setTimeout(done, 500));
  console.log(pid ? `stopped the app (pid ${pid})` : "no app pid recorded");
  process.exit(0);
}
if (args[0] !== "start") { console.error("usage: app.mjs start --ledger <file> --guard <usd> --capture <file> | start --keyless | stop"); process.exit(2); }

const keyless = args.includes("--keyless");
const ledger = opt("--ledger"), guard = opt("--guard"), capture = opt("--capture");
if (!keyless && (!ledger || !guard || !capture)) throw new Error("--ledger, --guard and --capture are required (files outside the repo)");
if (!keyless && !process.env.APP_OPENROUTER_API_KEY) throw new Error("APP_OPENROUTER_API_KEY is not set (by name)");
if (!existsSync(join(root, ".next", "BUILD_ID"))) throw new Error("no production build: run `pnpm build` first (keys removed)");
if (existsSync(join(root, ".env.local"))) throw new Error(".env.local exists: this stage never writes or reads one");
if (await health()) throw new Error(`something already answers on :${PORT}`);

// the sandbox's own project and owner, as sandbox-start wrote them
const sandboxEnv = parseDotEnv(readFileSync(join(sandbox, ".env.sandbox"), "utf8"));
const status = new Map([["API_URL", sandboxEnv.get("SUPABASE_URL")], ["ANON_KEY", sandboxEnv.get("SUPABASE_ANON_KEY")],
  ["PUBLISHABLE_KEY", sandboxEnv.get("SUPABASE_PUBLISHABLE_KEY")], ["SERVICE_ROLE_KEY", sandboxEnv.get("SUPABASE_SERVICE_ROLE_KEY")]]);
const login = new Map(readFileSync(join(sandbox, "owner-login.txt"), "utf8").split(/\r?\n/u).map((line) => line.match(/^\s*(Email|Password)\s*:\s*(.*?)\s*$/iu)).filter(Boolean).map((m) => [m[1].toLowerCase(), m[2]]));
const owner = { id: sandboxEnv.get("RPG_OWNER_USER_ID"), email: login.get("email"), password: login.get("password") };

// the base: the shell's system names only (appEnvironment's allowlist drops the rest), then the door's key under its own name
const base = Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^APP_|_KEY$|^ANTHROPIC_|^OPENROUTER_|^OPENAI_|^FAL_|^BEDROCK_|^AWS_/u.test(name)));
if (!keyless) Object.assign(base, { ANTHROPIC_PROVIDER: "openrouter", OPENROUTER_API_KEY: process.env.APP_OPENROUTER_API_KEY });
const env = appEnvironment(base, new Map(), status, owner, { prod: true, fake: false });
if (keyless) for (const name of Object.keys(env)) if (/^(ANTHROPIC|BEDROCK|OPENROUTER|OPENAI)_API_KEY$|^FAL_KEY$/u.test(name)) env[name] = "";
Object.assign(env, keyless ? { NEXT_TELEMETRY_DISABLED: "1" } : {
  NODE_OPTIONS: `--import ${join(root, "scripts/engine/merge-play-2-door.mjs")} --import ${join(root, "scripts/chaos-run-1/capture.mjs")}`,
  MERGE_PLAY_2_LEDGER: ledger, MERGE_PLAY_2_GUARD_USD: String(guard), CHAOS_RUN_1_CAPTURE: capture, NEXT_TELEMETRY_DISABLED: "1",
});
const named = Object.keys(env).filter((name) => /_KEY$/u.test(name)).sort();
// what reaches the app, by name only: the door's key and the sandbox's own Supabase keys (local, generated by the CLI)
console.log(`app env names with _KEY: ${named.join(", ")}`);
if (Object.keys(env).some((name) => name.startsWith("APP_") && name !== "APP_SANDBOX_TRUSTED_OWNER")) throw new Error("an APP_* name would reach the app");

const log = openSync(opt("--log", join(sandbox, keyless ? "chaos-app-keyless.log" : "chaos-app.log")), "a");
const next = join(root, "node_modules", "next", "dist", "bin", "next");
const child = spawn(process.execPath, [next, "start", "--port", String(PORT), "--hostname", "127.0.0.1"], { cwd: root, env, detached: true, stdio: ["ignore", log, log] });
child.unref();
writeFileSync(pidFile, String(child.pid));
for (let i = 0; i < 120; i++) {
  const h = await health();
  if (h?.trustedLocalOwner === true) { console.log(`the app answers on :${PORT} (pid ${child.pid}; stand-in ${h.standIn ? "on" : "off"})`); process.exit(0); }
  await new Promise((done) => setTimeout(done, 1000));
}
throw new Error("the app did not answer within two minutes: see the log");
