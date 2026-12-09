// WIZARD_POLISH_1 Part 4: the two synthetic openings the journal's first page is proven on (tests/wizard-polish-1-journal
// .test.mjs at $0; scripts/wizard-polish-1/journal-seed-proof.mjs with one Haiku call each; scripts/wizard-polish-1/
// lead-turn.mjs plays item 13's real-DM turn on SALTREACH). The shape of `examples.fantasy` (tests/dm-loop-fixture.mjs).
// Invented texts only — nothing from the owner's records or from any published adventure.

/** The synthetic campaign: a wizard at a dockside inn, with the sheet's hooks (a letter, a debt, a name). */
export const SALTREACH = {
  world: { title: "Saltreach Docks", premise: "A rainy harbour town of fishers and smugglers; a small cult has been seen near the old chapel. Ordinary fantasy rules (fifth edition)." },
  name: "Ilsa Venn",
  description: "Ilsa Venn, a wizard of the fifth level (Intelligence 18). I know arcana and old scripts. My old master, Oswin Hale, wrote that he would meet me at the Drowned Bell; his letter is in my spellbook, and he has not come. I owe twelve silver to Marta the net-mender. I am frail in a brawl. I carry a spellbook.",
  caps: ["a wizard of the fifth level", "arcana", "old scripts"], limits: ["frail in a brawl"], item: "spellbook",
  adventure: "Find out who has been dragging crates into the Drowned Bell at night. Open choices; no fixed explanation.",
  location: "The Drowned Bell",
  situation: "The taproom of the Drowned Bell, a dockside inn: low beams, a peat fire, wet coats steaming. Joren the innkeeper wipes the bar.",
  npc: "Joren",
  narration: "Rain on the shutters of the Drowned Bell. Joren, the innkeeper, wipes the bar and watches the door. The cellar door behind him has fresh tar on its hinges, though he swears nobody has been down there since spring. You can ask about the crates, look around, or order a drink.",
};

/** A synthetic opening shaped like the owner's first game (a clerk, a ledger, a knot) — nothing from the owner's records. */
export const YARD = {
  world: { title: "Greywater", premise: "A canal town of coal barges, steam cranes and fog, where the Brassward's constables keep the locks and every crate is counted twice." },
  name: "Edric Vane",
  description: "Edric Vane, a wizard of the tenth level and a former tally clerk of the Brassward yards. A letter from my sister in Saltmarsh sits unanswered in my coat. I owe forty crowns to Mother Gale, the pawnbroker on Lock Street. I am looking for Ambrose Kell, the foreman who signed my dismissal. I am frail in a brawl. I carry brass goggles.",
  caps: ["a wizard of the tenth level", "a former tally clerk of the Brassward yards"], limits: ["frail in a brawl"], item: "brass goggles",
  adventure: "The Brassward pays Edric to find where three crates of the yard's coal went, before the constables do. Open choices; no fixed explanation.",
  location: "The Brassward coal yard",
  situation: "A cinder yard on the canal, crates stacked in rows, a steam crane idle over the water.",
  npc: "Abel Thorne",
  narration: "Fog lifts off the canal as the lamps come on along the quay. Abel Thorne, the yard clerk, holds the ledger out to you with both hands. «Three crates short, Mr Vane. Three. I've counted it twice.» The rope on the last stack is not tied the way a railwayman ties it. Behind you the notice bell rings for the change of shift. What do you do?",
};
