import { shiftRequested } from "../../adventures/second-shift.ts";
import type { RuntimeSource } from "../server-contracts.ts";

// This material belongs only in the initial hidden-layer request. Never send it to the wizard.
export function shiftPrep(source: Pick<RuntimeSource, "adventureContext" | "dmOptions">, wishes: string) {
  if (!shiftRequested(source.adventureContext?.premise, wishes) || source.dmOptions?.pureSimulation === true) return "";
  return [
    "Second shift, a prepared situation. Respect the owner's additions, established facts and the world's rules. Translate names to the table's language.",
    "The six lamps are linked to the six trapped people. A handle works like a compass pointing to its miner. A light goes out on rescue. Preserve that property if a player unhooks one. Pay for each rescue and let shortcuts save real pump fuel. A setback can cost time without erasing a rescue.",
    "In the lower refuge a rescue spell slowed time forty years ago. Twenty-three more miners survived. Water is reaching the seal. Set a physical clock tied to water and fuel that only advances with world time. Leave an opportunity to intervene before each irreversible change.",
    "The hidden bank of lamps behind the board bears the names on the memorial. Dim light through cracks and a ringing speaking tube can betray it once the first lamps go dark. Let an earlier search or deduction work. If the call is answered, a miner wants his little boy sent home before dark. That boy is the foreman. Let the player decide what to tell him.",
    "Three independent ways into the refuge: the miner can describe a way in, a ventilation plan shows the old intake, a lamp cable runs through it. Let any one suffice. Keep the other ways optional. Put these observations and the compass lamp in the clues and wonder fields. Leave ordinary rooms alone.",
    "If the party leaves, the foreman can try with the remaining fuel. Keep the six and the twenty-three separate in the records. Respect a refusal, leave room for a quiet return and never move the hook to the next village.",
  ].join("\n");
}
