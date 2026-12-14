import { shiftRequested } from "../../adventures/second-shift.ts";
import type { RuntimeSource } from "../server-contracts.ts";

// This material belongs only in the initial hidden-layer request. Never send it to the wizard.
export function shiftPrep(source: Pick<RuntimeSource, "adventureContext" | "dmOptions">, wishes: string) {
  if (!shiftRequested(source.adventureContext?.premise, wishes) || source.dmOptions?.pureSimulation === true) return "";
  return [
    "Second shift, a prepared situation. Respect the owner's additions, established facts and the world's rules. Translate names to the table's language.",
    "Each of six handles points to its miner even when unhooked. The lamp goes dark on rescue. Set the price and fuel supply up front. Let the crew explain how long the pump buys them before asking for a decision. Pay each rescue. A shortcut saves fuel for a choice between protecting those left and opening the intake.",
    "In the lower refuge a rescue spell slowed time forty years ago. Twenty-three more miners survived. Water is reaching the seal. Set a physical clock tied to water and fuel that only advances with world time. Choose a fixed mark on the way out to measure the rising water. Leave an opportunity to intervene before each irreversible change.",
    "Show the brass memorial and a few names before the reveal. Record the first and last names in order and keep them fixed on return. The hidden lamps bear those names. A wire taps against the plaque even after the pump stops. Let a named roll call get individual replies. One miner wants his little boy home before dark. That boy is the foreman. Unless he hears it himself, leave disclosure to the player.",
    "Three ways in, available early: the miner on the speaking tube, a ventilation plan, the tapping wire to the old intake. Let any one suffice. Put the observations, test and telltale response in clues. Put the compass handle in wonder. Leave ordinary rooms alone.",
    "If the party leaves, the foreman can try with the remaining fuel. Keep the six and the twenty-three separate in the records. Respect a refusal, leave room for a quiet return and never move the hook to the next village.",
  ].join("\n");
}
