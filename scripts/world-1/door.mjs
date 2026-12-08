// WORLD_1: the one door every paid call of this stage leaves through — TWO_HANDS_1's (scripts/engine/two-hands-1-door.mjs),
// unchanged, under this stage's names. Loaded with `--import` into the one process that pays, and only there:
//   • every Anthropic request through OpenRouter is pinned: provider { order: ["anthropic"], allow_fallbacks: false };
//   • one ledger line per paid call (WORLD_1_LEDGER, a file outside the repository);
//   • once the ledger reaches WORLD_1_GUARD_USD no new paid call leaves (a 402 answered here), and a provider's 402
//     stops every later call; the Anthropic, OpenAI and Bedrock hosts are refused outright.
// It reads and writes no key.
if (!process.env.WORLD_1_LEDGER) throw new Error("WORLD_1_LEDGER is not set");
process.env.TWO_HANDS_LEDGER = process.env.WORLD_1_LEDGER;
process.env.TWO_HANDS_GUARD_USD = process.env.WORLD_1_GUARD_USD ?? "5.5";
await import("../engine/two-hands-1-door.mjs");
