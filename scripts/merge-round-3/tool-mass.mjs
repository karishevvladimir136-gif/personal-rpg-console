// MERGE_ROUND_3 Part 1 item 4: the DM toolset's count and estimated tokens per provider on the merged branch ($0).
//   node scripts/merge-round-3/tool-mass.mjs
import { estimateTokens } from "../../src/lib/gameplay/dm-loop/context.ts";
import { dmLoopToolset } from "../../src/lib/gameplay/dm-loop/loop.ts";
import { dmLoopTools } from "../../src/lib/gameplay/dm-loop/tools.ts";

const strict = dmLoopTools.filter((tool) => tool.strict?.anthropic !== false || tool.strict?.openai !== false).map((tool) => tool.name);
console.log(JSON.stringify({
  tools: dmLoopTools.length,
  strict: strict.length,
  nonStrict: dmLoopTools.filter((tool) => !strict.includes(tool.name)).map((tool) => tool.name),
  openaiTokens: estimateTokens(JSON.stringify(dmLoopToolset.openai)),
  anthropicTokens: estimateTokens(JSON.stringify(dmLoopToolset.anthropic)),
}, null, 2));
