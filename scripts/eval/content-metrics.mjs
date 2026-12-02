#!/usr/bin/env node
// DM_LAYER_2 Part 4: the measure of sagging over a campaign's journal (scripts/eval/lib/content-metrics.mjs has the rules).
//   node scripts/eval/content-metrics.mjs <journal.json> [--json]
// Prints one table per session and the campaign's row; no index is computed — the columns are reported, the owner reads.
import { readFileSync } from "node:fs";
import { contentMetrics, metricsMarkdown } from "./lib/content-metrics.mjs";

const file = process.argv.slice(2).find((arg) => !arg.startsWith("--"));
if (!file) { console.error("usage: node scripts/eval/content-metrics.mjs <journal.json> [--json]"); process.exit(2); }
const metrics = contentMetrics(JSON.parse(readFileSync(file, "utf8")));
console.log(process.argv.includes("--json") ? JSON.stringify(metrics, null, 2) : metricsMarkdown(metrics));
