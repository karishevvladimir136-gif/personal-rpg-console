// DUNGEON_1 Part 4 ($0): the 20-turn headless walk of the synthetic three-level mine, turn by turn — what the payload
// carries (cells seen / remembered, foes, doors) and what the records know per level. Writes docs/runs/dungeon-1/walk.json
// and prints a Markdown table. No model, no network.
//   node scripts/dungeon/dungeon-1-walk.mjs
import { writeFileSync } from "node:fs";
import { runMineWalk } from "../../src/lib/live2d/dungeon/mine-walk.ts";

const walk = runMineWalk("en");
const rows = walk.map((record) => {
  const here = record.views.here;
  return {
    turn: record.turn, player: record.player, on: record.on,
    calls: record.calls.length, refused: record.calls.filter((call) => !call.ok).length,
    seen: here?.counts.seen ?? 0, remembered: here?.counts.remembered ?? 0,
    foesInPayload: here?.foes.length ?? 0, doorsInPayload: here?.doors.length ?? 0,
    levelsInPayload: record.views.levels.length,
    fight: record.fight ? `${record.fight.grid.join("×")} on level ${record.fight.levelGrid.join("×")}` : "",
    known: record.known,
  };
});
writeFileSync("docs/runs/dungeon-1/walk.json", JSON.stringify(rows, null, 2));
console.log("| Turn | Player | Level | Calls (refused) | Seen | Remembered | Foes in payload | Doors | Fight | Known L1/L2/L3 |");
console.log("|---|---|---|---|---|---|---|---|---|---|");
for (const row of rows)
  console.log(`| ${row.turn} | ${row.player} | ${row.on} | ${row.calls} (${row.refused}) | ${row.seen} | ${row.remembered} | ${row.foesInPayload} | ${row.doorsInPayload} | ${row.fight} | ${row.known[1]}/${row.known[2]}/${row.known[3]} |`);
