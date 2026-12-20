// The sandbox launcher's pure parts (docs/SANDBOX.md): the derived config,
// the CLI status parsing and the app environment that keeps the owner's real
// Supabase values out of the sandbox.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { appEnvironment, parseFlags, parseStatusEnv, sandboxConfig } from "../scripts/sandbox-start.mjs";

test("the sandbox config is the committed config with its own project and ports", () => {
  const derived = sandboxConfig(readFileSync(new URL("../supabase/config.toml", import.meta.url), "utf8"));
  assert.match(derived, /^project_id = "personal-rpg-console-sandbox"$/m);
  assert.doesNotMatch(derived, /3432\d/);
  for (const port of [44320, 44321, 44322, 44323, 44324, 44327]) assert.ok(derived.includes(String(port)), String(port));
  assert.match(derived, /\[analytics\]\nenabled = false/);
  assert.match(derived, /site_url = "http:\/\/127\.0\.0\.1:3100"/);
  assert.throws(() => sandboxConfig('project_id = "x"\n[api]\nport = 1\n'), /changed shape/);
});

test("the CLI status is read as key=value lines", () => {
  const status = parseStatusEnv('API_URL="http://127.0.0.1:44321"\nANON_KEY="anon.key"\nSERVICE_ROLE_KEY="service.key"\nDB_URL="postgresql://x"\n');
  assert.equal(status.get("API_URL"), "http://127.0.0.1:44321");
  assert.equal(status.get("SERVICE_ROLE_KEY"), "service.key");
});

test("the app environment carries the AI keys but never the real project or owner", () => {
  const status = parseStatusEnv('API_URL="http://127.0.0.1:44321"\nANON_KEY="sandbox-anon"\nSERVICE_ROLE_KEY="sandbox-service"\n');
  const dotEnv = new Map([["OPENAI_API_KEY", "sk-test"], ["SUPABASE_URL", "http://127.0.0.1:34321"],
    ["SUPABASE_SERVICE_ROLE_KEY", "real-service"], ["RPG_OWNER_USER_ID", "real-owner"], ["NODE_ENV", "production"]]);
  const env = appEnvironment({ PATH: "/bin", SUPABASE_URL: "http://127.0.0.1:34321", RPG_LOCAL_OWNER_PASSWORD: "real" }, dotEnv, status,
    { id: "11111111-1111-4111-8111-111111111111", email: "owner@sandbox.local", password: "pw" }, { fake: true });
  assert.equal(env.PATH, "/bin");
  assert.equal(env.OPENAI_API_KEY, "", "--fake: no paid key reaches the app");
  assert.equal(env.SUPABASE_URL, "http://127.0.0.1:44321");
  assert.equal(env.SUPABASE_PUBLISHABLE_KEY, "sandbox-anon");
  assert.equal(env.SUPABASE_SERVICE_ROLE_KEY, "sandbox-service");
  assert.equal(env.RPG_OWNER_USER_ID, "11111111-1111-4111-8111-111111111111");
  assert.equal(env.RPG_LOCAL_OWNER_PASSWORD, "pw");
  assert.equal(env.RPG_TRUSTED_LOCAL_OWNER, "1");
  assert.equal(env.RPG_DM_FAKE_MODEL, "1");
  assert.equal(env.NODE_ENV, "development");
  assert.ok(!Object.values(env).includes("real-service") && !Object.values(env).includes("real-owner"));
  assert.equal(appEnvironment({}, new Map(), status, { id: "x", email: "e", password: "p" }, { fake: false }).RPG_DM_FAKE_MODEL, undefined);
});

test("fix run after session 2: --prod builds once and starts the production server (no dev server in play); --no-build reuses the last build", async () => {
  const { readFileSync } = await import("node:fs");
  const text = readFileSync(new URL("../scripts/sandbox-start.mjs", import.meta.url), "utf8");
  if (!text.includes('options.prod ? [next, "start", "--port", String(APP_PORT), "--hostname", "127.0.0.1"]')) throw new Error("no production start");
  if (!text.includes('await run(process.execPath, [next, "build"]')) throw new Error("no production build");
  if (!text.includes('await startApp(env, { prod: flags.has("--prod"), build: !flags.has("--no-build") });')) throw new Error("flags not wired");
});

test("--prod builds and serves as production and is the only way the sandbox owner opt-in is set", () => {
  const status = parseStatusEnv('API_URL="http://127.0.0.1:44321"\nANON_KEY="sandbox-anon"\n');
  const owner = { id: "11111111-1111-4111-8111-111111111111", email: "owner@sandbox.local", password: "pw" };
  const prod = appEnvironment({ NODE_ENV: "development" }, new Map(), status, owner, { fake: false, prod: true });
  assert.equal(prod.NODE_ENV, "production");
  assert.equal(prod.APP_SANDBOX_TRUSTED_OWNER, "1");
  assert.equal(prod.RPG_TRUSTED_LOCAL_OWNER, "1");
  const inherited = new Map([["APP_SANDBOX_TRUSTED_OWNER", "1"]]);
  const dev = appEnvironment({ APP_SANDBOX_TRUSTED_OWNER: "1" }, inherited, status, owner, { fake: false });
  assert.equal(dev.NODE_ENV, "development");
  assert.ok(!dev.APP_SANDBOX_TRUSTED_OWNER, "never on outside --prod (\"\" blocks the .env.local copy)");
  const text = readFileSync(new URL("../scripts/sandbox-start.mjs", import.meta.url), "utf8");
  assert.ok(text.includes('appEnvironment(process.env, dotEnvLocal, status, owner, { fake, prod: flags.has("--prod") })'));
  assert.ok(text.includes('if (fake && flags.has("--prod")) throw new SandboxError('));
});

test("PLAY_PACKAGE_1 decision 8: the app environment is an allowlist; APP_* and other tools' secrets never pass", () => {
  const status = parseStatusEnv('API_URL="http://127.0.0.1:44321"\nANON_KEY="sandbox-anon"\nSERVICE_ROLE_KEY="sandbox-service"\n');
  const owner = { id: "11111111-1111-4111-8111-111111111111", email: "owner@sandbox.local", password: "pw" };
  const shell = { RPG_DM_ASTRA_COMPACT_CAMPAIGN: "11111111-1111-4111-8111-111111111111", PATH: "/bin", HOME: "/home/x", HTTPS_PROXY: "http://proxy:1", NODE_EXTRA_CA_CERTS: "/ca.pem",
    APP_OPENROUTER_API_KEY: "app-or", APP_ANTHROPIC_API_KEY: "app-an", AWS_SECRET_ACCESS_KEY: "aws", GH_TOKEN: "gh",
    OPENROUTER_API_KEY: "shell-or", ANTHROPIC_PROVIDER: "openrouter", RPG_DM_FAKE_MODEL: "1" };
  const dotEnv = new Map([["ANTHROPIC_API_KEY", "file-an"], ["APP_FAL_KEY", "app-fal"], ["SUPABASE_URL", "http://real"], ["SOMETHING", "x"]]);
  const env = appEnvironment(shell, dotEnv, status, owner, { fake: false });
  for (const key of ["PATH", "HOME", "HTTPS_PROXY", "NODE_EXTRA_CA_CERTS"]) assert.equal(env[key], shell[key], key);
  assert.equal(env.OPENROUTER_API_KEY, "shell-or");
  assert.equal(env.RPG_DM_ASTRA_COMPACT_CAMPAIGN, shell.RPG_DM_ASTRA_COMPACT_CAMPAIGN);
  assert.equal(env.ANTHROPIC_PROVIDER, "openrouter");
  assert.equal(env.ANTHROPIC_API_KEY, "file-an");
  assert.equal(env.RPG_DM_FAKE_MODEL, undefined);
  assert.equal(env.SUPABASE_URL, "http://127.0.0.1:44321");
  for (const [key, value] of Object.entries(env)) if (key.startsWith("APP_")) assert.equal(value, "", key);
  assert.equal(env.AWS_SECRET_ACCESS_KEY, undefined);
  assert.equal(env.GH_TOKEN, undefined);
  // Names in .env.local outside the allowlist are set to "" so Next's own .env.local loading cannot bring them back.
  assert.equal(env.APP_FAL_KEY, "");
  assert.equal(env.SOMETHING, "");
  const values = Object.values(env);
  for (const secret of ["app-or", "app-an", "aws", "gh", "app-fal", "x"]) assert.ok(!values.includes(secret), secret);
  const fake = appEnvironment(shell, dotEnv, status, owner, { fake: true });
  for (const key of ["ANTHROPIC_API_KEY", "BEDROCK_API_KEY", "OPENROUTER_API_KEY", "OPENAI_API_KEY", "FAL_KEY"]) assert.equal(fake[key], "", key);
  assert.equal(fake.RPG_DM_FAKE_MODEL, "1");
  assert.equal(fake.RPG_DM_ASTRA_COMPACT_CAMPAIGN, "");
});

test("PLAY_PACKAGE_1 decision 8: --help and unknown flags print usage and never start", () => {
  assert.deepEqual(parseFlags(["--fake", "--no-browser"]), { action: "run" });
  assert.deepEqual(parseFlags([]), { action: "run" });
  assert.equal(parseFlags(["--help"]).action, "usage");
  assert.equal(parseFlags(["--help"]).exitCode, 0);
  assert.equal(parseFlags(["-h"]).exitCode, 0);
  const unknown = parseFlags(["--fake", "--bogus"]);
  assert.equal(unknown.action, "usage");
  assert.equal(unknown.exitCode, 2);
  assert.match(unknown.message, /--bogus/);
  const script = fileURLToPath(new URL("../scripts/sandbox-start.mjs", import.meta.url));
  // PATH empty: if the script tried to start it could not even find docker; usage comes before any of that.
  for (const [args, code] of [[["--help"], 0], [["--bogus"], 2]]) {
    const run = spawnSync(process.execPath, [script, ...args], { encoding: "utf8", env: { PATH: "" }, timeout: 20000 });
    assert.equal(run.status, code, run.stderr);
    assert.match(run.stdout + run.stderr, /Usage: node scripts\/sandbox-start\.mjs/);
    assert.doesNotMatch(run.stdout + run.stderr, /Docker is not running|Creating the sandbox|Starting the sandbox|Sandbox stopped/);
  }
});
