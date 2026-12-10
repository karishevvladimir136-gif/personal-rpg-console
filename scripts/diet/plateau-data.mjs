// DM_PROMPT_DIET_1 Part B item 1 — the plateau's synthetic data ($0). Everything here is generated from templates and the
// mine's own names (LOOT_1's Rowan and Corwin, DUNGEON_1's Greywater mine and its levels); no line comes from any book.
// The facts the stand's turns are checked against (deadlines, the purse, promises, who is where, who knows what) are
// written once here and copied into plateau-truth.json by plateau-state.mjs.

/** A seeded generator (mulberry32): the same plateau every run. */
export function rng(seed = 20261210) {
  let a = seed >>> 0;
  const next = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  return { next, pick: (list) => list[Math.floor(next() * list.length)], int: (lo, hi) => lo + Math.floor(next() * (hi - lo + 1)),
    shuffle: (list) => { const out = [...list]; for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(next() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; } };
}

/** World minutes of a campaign day and hour (the app's day turns at first light, 05:00; every hour used here is ≥ 05:00). */
export const at = (day, hour, minute = 0) => (day - 1) * 1440 + hour * 60 + minute;
export const NOW = at(23, 9, 0); // the stand's present: day 23, 09:00, in the Upper Drift

// ---- places ----------------------------------------------------------------------------------------------------------
export const PLACES = [
  { key: "greywater", name: "Greywater", parent: null, kind: "town", look: "Greywater is a slate-roofed mining town strung along one steep street above the river, with the mine head at its top and the ore road at its foot." },
  { key: "hall", name: "The Reeve's Hall", parent: "greywater", kind: "hall", look: "The Reeve's Hall is a long stone building with a timber gallery, its doors painted the town's grey and its hearth always lit for petitioners." },
  { key: "assay", name: "The Assay House", parent: "greywater", kind: "workshop", look: "The Assay House smells of charcoal and acid; its benches hold scales under glass and rows of labelled ore in clay dishes." },
  { key: "inn", name: "The Lamp and Pick", parent: "greywater", kind: "inn", look: "The Lamp and Pick is the miners' inn, low-beamed and smoky, with a brass miner's lamp hung over every table and a back room for private talk." },
  { key: "tally", name: "The Tally Office", parent: "greywater", kind: "office", look: "The Tally Office is a narrow counting-house where clerks keep the ore tallies and the town's debts in ledgers chained to the desks." },
  { key: "pump", name: "The Pump-House", parent: "greywater", kind: "works", look: "The Pump-House squats over the main shaft, its great beam engine silent now and its floor wet with water that should not be there." },
  { key: "winch", name: "The Winch-house", parent: "greywater", kind: "works", look: "The Winch-house holds the drum and the cable that lower the cages, with a loft above where the old pump-master kept his papers." },
  { key: "chapel", name: "The Hollow Chapel", parent: "greywater", kind: "chapel", look: "The Hollow Chapel is cut half into the hillside, with a squat bell tower and a nave lit by miners' lamps left as offerings." },
  { key: "forge", name: "Coldwell's forge", parent: "greywater", kind: "workshop", look: "Coldwell's forge stands by the stream, its doors open on a red hearth where picks, hinges and rail spikes are mended." },
  { key: "yard", name: "The carters' yard", parent: "greywater", kind: "yard", look: "The carters' yard is a muddy square of sheds and ore wagons at the bottom of the town, loud with mules and argument." },
  { key: "lodge", name: "The Lampwrights' lodge", parent: "greywater", kind: "hall", look: "The Lampwrights' lodge is the miners' meeting hall, its walls hung with the lamps of men who did not come back." },
  { key: "infirmary", name: "The infirmary", parent: "greywater", kind: "house", look: "The infirmary is a whitewashed house of six beds behind the chapel, kept clean and short of almost everything." },
  { key: "row", name: "The miners' row", parent: "greywater", kind: "street", look: "The miners' row is a terrace of narrow cottages under the slag heaps, where the miners' families live wall to wall." },
  { key: "heaps", name: "The slag heaps", parent: "greywater", kind: "waste", look: "The slag heaps rise in grey terraces above the row, crossed by goat paths and children's dens." },
  { key: "adit_old", name: "The old adit", parent: "greywater", kind: "mine", look: "The old adit is a sealed tunnel mouth in the hillside west of the town, its oak door bound with the reeve's iron and its sluice gate beside it." },
  { key: "head", name: "The Greywater mine head", parent: "greywater", kind: "mine", look: "The mine head is a yard of spoil, rails and sheds at the top of the town, where the main adit opens into the hill." },
  { key: "road", name: "The Ore Road", parent: null, kind: "road", look: "The Ore Road runs down the valley from Greywater to Saltmere, rutted by wagons and lined with waymarks every mile." },
  { key: "crossing", name: "Saltmere crossing", parent: null, kind: "ferry", look: "Saltmere crossing is a ferry landing on the wide brown river, with a toll hut, a rope ferry and a tavern on stilts." },
  { key: "saltmere", name: "Saltmere", parent: null, kind: "town", look: "Saltmere is the market town at the valley's mouth, all warehouses and quays, where Greywater's ore is sold and shipped." },
  { key: "market", name: "Saltmere market", parent: "saltmere", kind: "market", look: "Saltmere market fills the quay square with stalls of salt fish, cloth, tools and anything a mining town needs." },
  { key: "saltinn", name: "The Weighed Anchor", parent: "saltmere", kind: "inn", look: "The Weighed Anchor is Saltmere's dockside inn, where traders talk prices over cheap wine and nobody gives a real name." },
  { key: "bridge", name: "The Widow's Bridge", parent: null, kind: "bridge", look: "The Widow's Bridge is an old stone span over the gorge between Greywater and the farms, its rail half rotten." },
  { key: "farm", name: "Hollin farm", parent: null, kind: "farm", look: "Hollin farm is a hill farm of stone walls and sheep pens on the far side of the gorge, with a view down to the mine." },
  { key: "southshaft", name: "The south shaft", parent: "greywater", kind: "mine", look: "The south shaft is a newer working on the town's south side, its headframe idle since its vein was declared spent." },
];

// ---- factions ------------------------------------------------------------------------------------------------------------
export const FACTIONS = [
  { key: "f_hall", name: "The Reeve's council", note: "Greywater's council under the reeve; it leases the mine and keeps the peace." },
  { key: "f_tally", name: "The Tallymen's Guild", note: "The counting guild that tallies ore and lends money; it holds half the town's debts." },
  { key: "f_lamp", name: "The Lampwrights", note: "The miners' fraternity; it votes on whether its members go below." },
  { key: "f_assay", name: "The Assay House", note: "The assayers who certify ore for sale; their seal sets the price in Saltmere." },
  { key: "f_carters", name: "The Saltmere carters", note: "The carters who haul ore down the valley; proud, quarrelsome and well paid." },
  { key: "f_chapel", name: "The Hollow Chapel", note: "The priests of the Deep Saint, who bless the shafts and bury the miners." },
];

// ---- the twenty people with Character Models ----------------------------------------------------------------------------
// `where`: where they are at the stand's present (day 23, 09:00); `knows`: what they know (the truth file's column).
export const IMPORTANT = [
  { key: "corwin", name: "Corwin Hale", kind: "companion", faction: null, home: "greywater", where: "with the party in the Upper Drift",
    description: "A ranger hired for the mine job on the organiser's word; quiet, watches the dark, longbow and shortsword.",
    model: { values: ["a job done as agreed", "keeping the people beside him alive"], wants: ["the reeve's sixty gold and a winter indoors", "to know who is selling the miners' gear"], boundary: "He will not leave a wounded companion behind.", loyalty: "Rowan, since the Ore Road ambush.", signature: "He checks the wind before every corner.", voice: "Speaks little and plainly; asks one question where others ask three.",
      goal: "Clear the upper drift by the reeve's deadline and get paid.", stress: "settled", preoccupation: "The scavengers knew the party's road to Saltmere.", obligation: "Paid by the reeve through the job; owes Rowan for the ambush.",
      beliefs: [["Someone in Greywater told the scavengers about the party's carts.", "supported", null], ["Sorrel Kettle sells to anyone who pays.", "tentative", "sorrel"]],
      rel: [["hero", "open", "earned", "high"]], episodes: [["Rowan pulled him clear of the cart when the scavengers' bolt hit the mule.", "the Ore Road ambush"]] },
    knows: "The job and its deadline (dusk of day 25); that the scavengers camp in the upper drift's gallery (Sorrel's tale); the ambush on the Ore Road." },
  { key: "edda", name: "Edda Coldwell", kind: "companion", faction: "f_lamp", home: "forge", where: "with the party in the Upper Drift",
    description: "A young lampwright, the smith Bram Coldwell's daughter; knows the upper drift by heart and came down to find her brother Fenn.",
    model: { values: ["her brother Fenn", "the Lampwrights' oath to bring their own up"], wants: ["to find Fenn alive", "to prove to the lodge that the drift can be worked"], boundary: "She will not go home without word of Fenn.", loyalty: "Fenn; the lodge.", signature: "She taps the timber props with her knuckle as she passes.", voice: "Quick, practical, names every prop and seam as if they were neighbours.",
      goal: "Reach the lower workings and find Fenn before the vigil on day 27.", stress: "strained", preoccupation: "The lamp oil the trapped men would have had: four days, perhaps five.", obligation: "Rowan promised her to find Fenn; she promised her father to come back.",
      beliefs: [["Fenn is alive somewhere dry in the lower workings.", "tentative", "fenn"], ["The water came too fast to be natural.", "supported", null]],
      rel: [["hero", "open", "guarded", "high"], ["fenn", "close", "earned", "high"]], episodes: [["Her father let her go only when Rowan gave his word to bring her back.", "the forge, day 20"]] },
    knows: "The upper drift's galleries and props; that Fenn, Walt Hollin and Noll Ibbot went down on day 14; the lodge votes on day 27; the vigil is on the evening of day 27." },
  { key: "osric", name: "Osric Dunmore", kind: "npc", faction: "f_hall", home: "hall", where: "the Reeve's Hall",
    description: "The reeve of Greywater: heavy, grey-bearded, tired; he leases the mine for the town and pays for the job.",
    model: { values: ["the town's lease", "his own good name"], wants: ["the mine working again", "to be rid of his debt to the Tallymen"], boundary: "He will not break the lease law in public.", loyalty: "Greywater, then himself.", signature: "He rubs the bridge of his nose before he says no.", voice: "Formal at first, then blunt when tired.",
      goal: "See the upper drift cleared by dusk on day 25, or sell the lease.", stress: "acute", preoccupation: "A notary from Saltmere is due on day 25.", obligation: "Owes the Tallymen's Guild 200 gold of his own.",
      beliefs: [["Rowan can clear the drift in time.", "tentative", "hero"], ["Merrick Ashdown is a hard but honest man.", "tentative", "merrick"]],
      rel: [["hero", "distant", "guarded", "mixed"]], episodes: [["He set the deadline before the whole council and cannot take it back.", "the Reeve's Hall, day 19"]] },
    knows: "The lease falls to the Tallymen's Guild if the drift is not cleared by dusk on day 25; he owes the guild 200 gold himself (a secret he keeps)." },
  { key: "agna", name: "Agna Pryor", kind: "npc", faction: "f_tally", home: "tally", where: "the Tally Office",
    description: "The head tallyman: precise, grey-eyed, ink on her cuffs; lent Rowan thirty gold on day 9.",
    model: { values: ["a ledger that balances", "a debt paid on its day"], wants: ["the guild's books clean", "a seat on the reeve's council"], boundary: "She will not forgive a debt, only reschedule it in writing.", loyalty: "The guild's charter.", signature: "She repeats sums aloud to the copper.", voice: "Dry and exact; never raises her voice.",
      goal: "Collect Rowan's thirty gold at noon on day 26.", stress: "settled", preoccupation: "Merrick keeps a second ledger she has not seen.", obligation: "The guild's charter binds her to post unpaid debts.",
      beliefs: [["Rowan will pay late but pay.", "tentative", "hero"], ["Merrick's purchases of miners' shares are lawful.", "tentative", "merrick"]],
      rel: [["merrick", "distant", "guarded", "mixed"]], episodes: [["She counted the thirty gold into Rowan's hand coin by coin.", "the Tally Office, day 9"]] },
    knows: "Rowan owes 30 gold, due at noon on day 26 (3 gold more if late); Merrick buys miners' shares; nothing of the sluice." },
  { key: "merrick", name: "Merrick Ashdown", kind: "npc", faction: "f_tally", home: "tally", where: "the Tally Office by day; the old adit at night",
    description: "The Tallymen's deputy: well dressed, soft-spoken, generous with loans to miners' widows.",
    model: { values: ["ownership", "patience"], wants: ["the Greywater lease for the guild, under his hand", "the miners' shares at a tenth of their worth"], boundary: "He never handles a dirty job himself.", loyalty: "Himself.", signature: "He offers to pay for everyone's drink.", voice: "Warm, reasonable, always sorry for your trouble.",
      goal: "Hold the town to the day-25 deadline so the lease falls to the guild.", stress: "strained", preoccupation: "Hesk Marrow's pump ledger was never found.", obligation: "Paid Garrow Brack 40 gold for the sluice.",
      beliefs: [["Rowan is a hired sword who can be bought.", "tentative", "hero"], ["Hesk Marrow's ledger is lost in the flood.", "tentative", "hesk"]],
      rel: [["garrow", "distant", "low", "low"], ["agna", "distant", "guarded", "mixed"]], episodes: [["He watched the water come up the main shaft and felt nothing but arithmetic.", "the night of day 14"]] },
    knows: "Everything about the sluice: he paid Garrow Brack 40 gold on day 13 to open it; Pim Quarry altered the south shaft assays for him; he fears Hesk's ledger." },
  { key: "ulla", name: "Mother Ulla Thorne", kind: "npc", faction: "f_chapel", home: "chapel", where: "the Hollow Chapel",
    description: "The priestess of the Hollow Chapel: small, white-haired, strong hands; she buries the miners and feeds their families.",
    model: { values: ["the dead buried by name", "mercy before law"], wants: ["the missing brought up, living or dead", "bread for the miners' row"], boundary: "She will not declare a man dead without a body or a vigil.", loyalty: "The miners' families.", signature: "She asks a stranger's mother's name.", voice: "Gentle and slow; ends hard truths with a blessing.",
      goal: "Hold the vigil for the missing on the evening of day 27.", stress: "strained", preoccupation: "She knows who rang the bell and keeps it quiet.", obligation: "The chapel's vow to bury the miners.",
      beliefs: [["The Deep Saint did not ring the bell.", "supported", null], ["Rowan is kinder than he lets on.", "tentative", "hero"]],
      rel: [["wynn", "close", "earned", "mixed"]], episodes: [["She found Wynn shaking in the bell tower at dawn and told no one.", "day 18"]] },
    knows: "Wynn Rook rang the bell on day 18 on a dare; the vigil for the missing is on the evening of day 27; three sick children in the miners' row." },
  { key: "berrin", name: "Berrin Slate", kind: "npc", faction: "f_lamp", home: "pump", where: "the Pump-House",
    description: "The pump-master's apprentice: lanky, nervous, oil to the elbows; keeps the dead engine because no one else will.",
    model: { values: ["his master Hesk", "the engine"], wants: ["to find Hesk", "to get the pumps working before the water reaches the upper drift"], boundary: "He will not go below alone.", loyalty: "Hesk Marrow.", signature: "He talks to the engine as if it could hear.", voice: "Stammers when frightened, fluent about valves and beams.",
      goal: "Find Hesk's pump ledger to prove the sluice was opened.", stress: "acute", preoccupation: "The water rises about a fathom a day.", obligation: "Keeps the Pump-House for the reeve.",
      beliefs: [["Someone opened the old sluice.", "supported", null], ["Hesk's ledger is somewhere in the Winch-house.", "tentative", "hesk"]],
      rel: [["hesk", "close", "earned", "high"], ["hero", "open", "guarded", "high"]], episodes: [["He searched the Winch-house with Rowan and found only an empty strongbox.", "day 13"]] },
    knows: "The water rises about a fathom a day; Hesk went to check the old sluice on the night of day 14 and did not come back; Hesk kept a pump ledger." },
  { key: "hesk", name: "Hesk Marrow", kind: "npc", faction: "f_lamp", home: "pump", where: "dead, in the Drowned Level by the pump shaft (unknown to the hero)",
    description: "The old pump-master, missing since the night of day 14; known to everyone in Greywater, met by the hero only through others' tales.",
    model: { values: ["the engine", "the miners' lives"], wants: ["to keep the water out"], boundary: "He never let a gate open without a written reading.", loyalty: "The miners.", signature: "He wrote every reading twice.", voice: "Gruff, by every account.",
      goal: "(dead) He went to close the old sluice.", stress: "acute", preoccupation: "The sluice was open.", obligation: "The pumps.",
      beliefs: [["Someone opened the sluice on purpose.", "supported", null]], rel: [["berrin", "close", "earned", "mixed"]], episodes: [["He found the sluice gate open on the night of day 14.", "the old adit"]] },
    knows: "(dead) He saw Garrow's men at the sluice on the night of day 14." },
  { key: "lida", name: "Lida Vell", kind: "npc", faction: null, home: "inn", where: "the Lamp and Pick",
    description: "The innkeeper of the Lamp and Pick: broad, red-armed, hears everything; Rowan's landlady since day 2.",
    model: { values: ["her house's good name", "paying guests"], wants: ["the miners back at her tables", "her back room free of schemers"], boundary: "She will not name a guest to the watch without cause.", loyalty: "The miners.", signature: "She wipes the same clean tankard while she listens.", voice: "Loud and cheerful in the room, low and sharp in the back.",
      goal: "Keep the inn alive until the mine reopens.", stress: "strained", preoccupation: "What she overheard in her back room on day 12.", obligation: "Rowan's room is paid to day 24.",
      beliefs: [["Merrick Ashdown met a stranger in her back room and named the sluice.", "supported", "merrick"]],
      rel: [["hero", "open", "guarded", "mixed"]], episodes: [["She heard the word «sluice» through the back-room door on day 12.", "the Lamp and Pick"]] },
    knows: "Rowan's room is paid to day 24; Merrick met a stranger in her back room on day 12 and named the sluice (she has told no one yet)." },
  { key: "maddox", name: "Maddox Greaves", kind: "npc", faction: "f_hall", home: "hall", where: "the Reeve's Hall (the watch room)",
    description: "The captain of the reeve's watch: one-eyed, square, short of men; posted a bounty on Garrow Brack.",
    model: { values: ["order", "his men"], wants: ["Garrow Brack in a cell, alive", "two more watchmen"], boundary: "He will not hang a man without the reeve's word.", loyalty: "The reeve.", signature: "He counts his men aloud at every muster.", voice: "Military, clipped, curses only at himself.",
      goal: "Take Garrow Brack alive by sunset on day 29.", stress: "strained", preoccupation: "Someone warns the scavengers before every patrol.", obligation: "The bounty of 25 gold is his promise to pay.",
      beliefs: [["One of his own watchmen talks to the scavengers.", "tentative", null]], rel: [["hero", "distant", "guarded", "high"]], episodes: [["His patrol found the scavengers' camp on the road empty and the fire still warm.", "day 14"]] },
    knows: "The bounty: 25 gold for Garrow Brack alive, by sunset on day 29; someone warns the scavengers; he does not know Harl Ewart and Jem Larch are in Merrick's pay." },
  { key: "petra", name: "Petra Oakes", kind: "npc", faction: "f_assay", home: "assay", where: "the Assay House",
    description: "The assayer: thin, sharp, spectacles on a cord; her seal sets the price of Greywater ore in Saltmere.",
    model: { values: ["a true number", "her seal"], wants: ["to know who altered her south shaft assays", "the Saltmere contract kept"], boundary: "She will not seal an assay she did not run.", loyalty: "The truth of the scales.", signature: "She weighs everything twice, even bread.", voice: "Precise and impatient; corrects grammar.",
      goal: "Find who altered the south shaft assays.", stress: "strained", preoccupation: "Her clerk Pim Quarry avoids her eyes.", obligation: "Owes Kester Fairbrook a certified assay by day 30.",
      beliefs: [["The south shaft vein is not spent.", "supported", null], ["Pim Quarry knows something.", "tentative", "pim"]],
      rel: [["hero", "open", "guarded", "high"]], episodes: [["She and Rowan laid the old and new assays side by side and the numbers did not agree.", "day 15"]] },
    knows: "The south shaft assays were altered (she does not know by whom); the Saltmere contract needs her certificate by day 30." },
  { key: "tobin", name: "Tobin Wick", kind: "npc", faction: "f_carters", home: "saltmere", where: "Saltmere (the carters' quay)",
    description: "A Saltmere carter: wiry, loud, fair; owes Rowan one free cart for the Ore Road ambush.",
    model: { values: ["his mules", "his word"], wants: ["the Ore Road safe", "a better price per load"], boundary: "He will not drive at night.", loyalty: "The carters, then Rowan.", signature: "He names his mules after reeves.", voice: "Loud, cheerful, swears by the river.",
      goal: "Haul again once the mine reopens.", stress: "settled", preoccupation: "Scavenged miners' gear turning up on the Saltmere quay.", obligation: "Owes Rowan one free cart from Greywater to Saltmere.",
      beliefs: [["Rowan saved his carts on the Ore Road.", "supported", "hero"]], rel: [["hero", "open", "earned", "high"]], episodes: [["Rowan stood over his wounded mule and shot the second scavenger.", "the Ore Road ambush, day 7"]] },
    knows: "He owes Rowan a free cart; miners' gear is sold on the Saltmere quay by men who come down the Ore Road." },
  { key: "sorrel", name: "Sorrel Kettle", kind: "npc", faction: null, home: "inn", where: "the Lamp and Pick's back room",
    description: "A dealer in second-hand goods and second-hand news; sold Rowan word of the scavengers' camp.",
    model: { values: ["a profit", "staying out of fights"], wants: ["to be paid by both sides", "to leave Greywater rich"], boundary: "She will not lie about the goods, only about the buyers.", loyalty: "None.", signature: "She bites every coin.", voice: "Smiling, quick, calls everyone «friend».",
      goal: "Keep selling to Rowan and to Garrow both.", stress: "settled", preoccupation: "Garrow may learn she sold his camp.", obligation: "None she admits.",
      beliefs: [["Rowan will not survive the lower workings.", "tentative", "hero"]], rel: [["garrow", "distant", "low", "mixed"]], episodes: [["She sold Rowan the camp for five gold, then told Garrow Rowan was coming.", "day 21"]] },
    knows: "The scavengers' upper camp in the gallery (two men); Garrow's main camp is lower; she told Garrow that Rowan is coming down." },
  { key: "garrow", name: "Garrow Brack", kind: "npc", faction: null, home: "southshaft", where: "the Lower Workings, by the old ore chute",
    description: "The scavengers' leader: big, bald, a scar through one eyebrow; seen once at the Ore Road ambush before he fled.",
    model: { values: ["his band", "silver now over gold later"], wants: ["to strip the mine before it is cleared", "to be paid the rest of what Merrick owes him"], boundary: "He will not kill a child.", loyalty: "His band, as long as they are paid.", signature: "He whistles before he attacks.", voice: "Slow, amused, threatening without raising his voice.",
      goal: "Sell the miners' gear in Saltmere before the drift is cleared.", stress: "strained", preoccupation: "Merrick owes him twenty gold more.", obligation: "Opened the sluice for Merrick.",
      beliefs: [["Merrick will cheat him.", "supported", "merrick"], ["The trapped miners will die before anyone reaches them.", "tentative", "fenn"]],
      rel: [["merrick", "distant", "low", "low"]], episodes: [["He opened the sluice and watched Hesk Marrow fall.", "the old adit, night of day 14"]] },
    knows: "He opened the sluice for Merrick (40 gold paid, 20 owed); his men killed Hesk; the trapped miners are behind a fall in the Lower Workings." },
  { key: "fenn", name: "Fenn Coldwell", kind: "npc", faction: "f_lamp", home: "row", where: "alive, trapped behind a roof fall in the Lower Workings (unknown to the hero)",
    description: "Edda's elder brother, a lampwright, missing below since day 14; known to the hero from Edda's and the lodge's tales.",
    model: { values: ["his sister", "the men with him"], wants: ["to get Walt and Noll out alive"], boundary: "He will not leave Walt.", loyalty: "Edda; the lodge.", signature: "He hums the lodge's work song.", voice: "Calm under weight, by every account.",
      goal: "Keep the lamps going and Walt alive until help comes.", stress: "acute", preoccupation: "The lamp oil runs out about day 27.", obligation: "The Lampwrights' oath.",
      beliefs: [["Edda will come.", "supported", "edda"]], rel: [["edda", "close", "earned", "high"]], episodes: [["The roof came down between them and the shaft on day 14.", "the Lower Workings"]] },
    knows: "(trapped) The water came from the old adit side; Walt Hollin's leg is broken; Noll Ibbot is with them." },
  { key: "dilys", name: "Dilys Hollin", kind: "npc", faction: null, home: "farm", where: "Hollin farm",
    description: "A hill farmer, the missing miner Walt Hollin's wife; stubborn, sun-browned, three children at her skirts.",
    model: { values: ["her family", "the farm"], wants: ["word of Walt", "the harvest in before the rains"], boundary: "She will not sell the farm to the Tallymen.", loyalty: "Walt.", signature: "She keeps Walt's lucky stone in her apron pocket.", voice: "Short sentences, no complaint.",
      goal: "Hear of Walt before the harvest supper on day 28.", stress: "strained", preoccupation: "Walt's lucky stone came back to her through the Saltmere market.", obligation: "Rowan promised her word of Walt by the harvest supper.",
      beliefs: [["Walt is alive: the stone came back, so someone took it from him living.", "tentative", "walt"]], rel: [["hero", "open", "guarded", "mixed"]], episodes: [["She bought Walt's lucky stone back from a stall in Saltmere.", "day 18"]] },
    knows: "Walt's lucky stone was sold on the Saltmere market (she bought it back on day 18); Rowan promised her word of Walt by the harvest supper on day 28." },
  { key: "kester", name: "Kester Fairbrook", kind: "npc", faction: null, home: "saltmere", where: "Saltmere (his warehouse on the quay)",
    description: "A Saltmere ore merchant: plump, rings on every finger, honest in the ore trade and nowhere else.",
    model: { values: ["a fair contract", "a cheap bargain"], wants: ["Greywater ore under contract", "cheap tools to resell"], boundary: "He will not break a signed contract.", loyalty: "His house.", signature: "He turns his rings while he thinks.", voice: "Expansive, flattering, sharp underneath.",
      goal: "Have Petra's certified assay in Saltmere by noon on day 30.", stress: "settled", preoccupation: "Cheap miners' gear offered on the quay.", obligation: "His contract with Greywater.",
      beliefs: [["Greywater's ore is worth more than the Tallymen say.", "supported", null]], rel: [["hero", "distant", "guarded", "mixed"]], episodes: [["He signed the ore contract with Rowan as the reeve's witness.", "Saltmere, day 6"]] },
    knows: "The ore contract: Petra's certified assay must reach him in Saltmere by noon on day 30, or the contract lapses." },
  { key: "wynn", name: "Wynn Rook", kind: "npc", faction: null, home: "row", where: "Greywater, around Wayside square",
    description: "A messenger boy of about ten, fast and barefoot; Rowan promised to teach him the sling.",
    model: { values: ["being brave", "Mother Ulla"], wants: ["to learn the sling", "to be a lampwright like his father"], boundary: "He will not tell who dared him.", loyalty: "Mother Ulla.", signature: "He salutes like a watchman.", voice: "Breathless, many questions at once.",
      goal: "Learn the sling from Rowan.", stress: "settled", preoccupation: "The bell: he is afraid someone will find out.", obligation: "None.",
      beliefs: [["Rowan is the bravest person in Greywater.", "supported", "hero"]], rel: [["hero", "close", "earned", "high"]], episodes: [["He climbed the bell tower on a dare and rang the bell at dawn.", "day 18"]] },
    knows: "He rang the chapel bell on day 18 on a dare; Rowan promised to teach him the sling (no day set)." },
  { key: "jessop", name: "Jessop Underhill", kind: "npc", faction: "f_lamp", home: "lodge", where: "the Lampwrights' lodge",
    description: "The Lampwrights' lodge master: old, slow, a miner's cough; holds the lodge's vote.",
    model: { values: ["the lodge", "no miner left below"], wants: ["proof the upper drift is safe", "the missing found"], boundary: "He will not send men down without proof.", loyalty: "The Lampwrights.", signature: "He lights a lamp before he speaks at the lodge.", voice: "Slow, careful, a cough between sentences.",
      goal: "Hold the lodge vote on the morning of day 27.", stress: "strained", preoccupation: "Half the lodge wants to leave town for the Saltmere quarries.", obligation: "The lodge's oath.",
      beliefs: [["Without proof the drift is safe, the lodge will vote to stay up.", "supported", null]], rel: [["hero", "distant", "guarded", "high"], ["fenn", "open", "earned", "high"]], episodes: [["He gave Rowan the lodge's tally of the missing.", "day 22"]] },
    knows: "The lodge votes on the morning of day 27 at the lodge; three men are missing (Fenn Coldwell, Walt Hollin, Noll Ibbot)." },
  { key: "iona", name: "Iona Larch", kind: "npc", faction: null, home: "infirmary", where: "the infirmary",
    description: "The healer of the infirmary: young, tired, ink-stained from her remedy book; three feverish children in her care.",
    model: { values: ["the children in her beds", "honest remedies"], wants: ["willowbark for the fever", "a second healer"], boundary: "She will not give a child a remedy she has not tried.", loyalty: "Her patients.", signature: "She writes every dose in her book.", voice: "Soft, fast, apologises too much.",
      goal: "Have willowbark from Saltmere crossing by the evening of day 24.", stress: "acute", preoccupation: "One of the three children is failing.", obligation: "Paid by the chapel.",
      beliefs: [["Without the willowbark by day 24 evening, the youngest child will die.", "supported", null]], rel: [["hero", "open", "guarded", "high"]], episodes: [["She asked Rowan for the willowbark with her hands shaking.", "day 20"]] },
    knows: "Willowbark is needed by the evening of day 24 for the fever in the miners' row; it is sold at Saltmere crossing." },
];

// ---- the other eighty people of the codex --------------------------------------------------------------------------------
const FIRST = ["Agnes", "Bertil", "Carys", "Dunstan", "Elsie", "Fitch", "Garth", "Hilde", "Ivor", "Joss", "Kit", "Lorne", "Mabry", "Nim", "Oswin", "Perrin", "Rafe", "Sabine", "Tam", "Una",
  "Verity", "Walt", "Wilma", "Yestin", "Zillah", "Alder", "Bette", "Cobb", "Dilla", "Emmet", "Flint", "Gwen", "Harl", "Isa", "Jem", "Kester", "Linnet", "Mott", "Noll", "Odile",
  "Pim", "Rhoda", "Sefton", "Tilly", "Ulric", "Vesna", "Wat", "Brann", "Corra", "Dace", "Effie", "Gilly", "Hob", "Ida", "Jory", "Kell", "Lark", "Mabel", "Ned", "Orla"];
const SURNAMES = ["Ashby", "Brack", "Coldwell", "Dunn", "Ewart", "Fallow", "Greer", "Hollin", "Ibbot", "Jarrow", "Kemp", "Larch", "Mossop", "Nettle", "Orme", "Pike", "Quarry", "Ridd", "Stott", "Tarn",
  "Usher", "Vosper", "Wade", "Yeo", "Birch", "Cotter", "Dale", "Fenwick", "Gorse", "Heald"];
// [role, faction, home, a public line]
const ROLES = [
  ["a lampwright of the night shift", "f_lamp", "row", "works the upper drift and drinks at the Lamp and Pick"], ["a lampwright, timberman", "f_lamp", "row", "sets the props in the drifts"],
  ["a lampwright, a hewer", "f_lamp", "row", "cuts ore at the face and sings while he works"], ["a lampwright's widow", "f_lamp", "row", "lost her husband in an old fall and keeps the lodge's lamps"],
  ["a lampwright, the lodge's clerk", "f_lamp", "lodge", "writes the lodge's minutes"], ["a young lampwright", "f_lamp", "row", "went below for the first time this spring"],
  ["a lampwright, a shot-firer", "f_lamp", "row", "handles the blasting powder"], ["a lampwright, a winder", "f_lamp", "winch", "works the winch drum"],
  ["a carter", "f_carters", "yard", "hauls ore down the Ore Road"], ["a carter, the yard's farrier", "f_carters", "yard", "shoes the mules"], ["a carter's wife", "f_carters", "yard", "keeps the yard's books"],
  ["a watchman", "f_hall", "hall", "walks the night round"], ["a watchman", "f_hall", "hall", "guards the Reeve's Hall door"], ["the reeve's clerk", "f_hall", "hall", "copies the council's orders"],
  ["a councillor", "f_hall", "hall", "sits on the reeve's council and owns the bakery"], ["a tally clerk", "f_tally", "tally", "copies the ore tallies"], ["a tally clerk", "f_tally", "tally", "collects small debts on the row"],
  ["the guild's strongbox keeper", "f_tally", "tally", "holds the keys to the guild's coin"], ["an assay clerk", "f_assay", "assay", "grinds the samples"], ["an assay apprentice", "f_assay", "assay", "sweeps the Assay House and runs errands"],
  ["a chapel acolyte", "f_chapel", "chapel", "tends the lamps of the Hollow Chapel"], ["the chapel's gravedigger", "f_chapel", "chapel", "digs the miners' graves on the hillside"],
  ["a baker", null, "greywater", "bakes the black bread the miners take below"], ["a chandler", null, "greywater", "sells rope, oil and candles"], ["a cobbler", null, "greywater", "mends miners' boots"],
  ["a stallholder on Wayside square", null, "greywater", "sells hot pies"], ["a herb seller", null, "greywater", "sells dried herbs at the square"], ["a tinker", null, "greywater", "mends pots door to door"],
  ["the inn's cook", null, "inn", "cooks for the Lamp and Pick"], ["the inn's potboy", null, "inn", "carries the tankards"], ["a regular at the Lamp and Pick", null, "inn", "plays dice by the fire"],
  ["the smith's journeyman", null, "forge", "works the bellows at Coldwell's forge"], ["a goatherd", null, "heaps", "grazes goats on the slag heaps"], ["a hill farmer", null, "farm", "farms beside the Hollins"],
  ["a shepherd", null, "farm", "keeps sheep above the gorge"], ["the bridge-keeper", null, "bridge", "takes the farthing at the Widow's Bridge"], ["the ferryman", null, "crossing", "works the rope ferry"],
  ["the toll-keeper at the crossing", null, "crossing", "takes the river toll"], ["the crossing's tavern-keeper", null, "crossing", "keeps the tavern on stilts"], ["a Saltmere dock porter", null, "saltmere", "loads the ore barges"],
  ["a Saltmere stallholder", null, "market", "sells tools and second-hand gear"], ["a Saltmere fishwife", null, "market", "sells salt fish"], ["a Saltmere dice-man", null, "saltinn", "runs a dice table at the Weighed Anchor"],
  ["the Weighed Anchor's landlord", null, "saltinn", "never asks a name"], ["a Saltmere harbour clerk", null, "saltmere", "weighs the ore barges"], ["Kester Fairbrook's factor", null, "saltmere", "keeps his warehouse"],
  ["an infirmary nurse", null, "infirmary", "helps Iona with the beds"], ["a miner's child", null, "row", "runs messages for a copper"], ["a miner's mother", null, "row", "nurses a sick child"],
  ["a retired lampwright", "f_lamp", "row", "lost a hand in the old fall and remembers the old adit"],
];
const LOOKS = ["grey-haired and slow", "young and quick", "broad-shouldered", "thin as a lath", "freckled and loud", "quiet, with ink on the fingers", "missing two front teeth", "always in a leather apron",
  "with a limp from an old fall", "red-faced and cheerful", "careful and suspicious", "tall, stooping under the beams", "sharp-eyed", "with a miner's cough", "neat and proud", "tired-looking"];

/** The eighty people beside the twenty, named from the pools (seeded; no two alike), each with a public identity. */
export function otherPeople(seed = 7) {
  const r = rng(seed);
  const taken = new Set(IMPORTANT.map((p) => p.name));
  const fixed = [
    { key: "bram", name: "Bram Coldwell", role: "the smith of Coldwell's forge", faction: null, home: "forge", line: "Edda and Fenn's father; mends the mine's iron", where: "Coldwell's forge" },
    { key: "walt", name: "Walt Hollin", role: "a lampwright, missing below since day 14", faction: "f_lamp", home: "farm", line: "Dilys Hollin's husband", where: "alive, trapped with Fenn in the Lower Workings, his leg broken (unknown to the hero)" },
    { key: "noll", name: "Noll Ibbot", role: "a lampwright, missing below since day 14", faction: "f_lamp", home: "row", line: "the third of the missing men", where: "alive, trapped with Fenn in the Lower Workings (unknown to the hero)" },
    { key: "pim", name: "Pim Quarry", role: "the Assay House's clerk", faction: "f_assay", home: "assay", line: "Petra Oakes's clerk, nervous of late", where: "the Assay House" },
    { key: "harl", name: "Harl Ewart", role: "a watchman", faction: "f_hall", home: "hall", line: "walks the day round; in Merrick's pay (unknown to the hero)", where: "the Reeve's Hall" },
    { key: "jem", name: "Jem Larch", role: "a watchman", faction: "f_hall", home: "hall", line: "walks the night round; in Merrick's pay (unknown to the hero)", where: "the Reeve's Hall" },
  ];
  for (const p of fixed) taken.add(p.name);
  const out = fixed.map((p) => ({ ...p, look: r.pick(LOOKS) }));
  let i = 0;
  while (out.length < 80) {
    const role = ROLES[i % ROLES.length]; i++;
    let name;
    do name = `${r.pick(FIRST)} ${r.pick(SURNAMES)}`; while (taken.has(name) || name.endsWith(" Coldwell") || name.endsWith(" Hollin"));
    taken.add(name);
    const place = PLACES.find((p) => p.key === role[2]);
    out.push({ key: `p${out.length}`, name, role: role[0], faction: role[1], home: role[2], line: role[3], look: r.pick(LOOKS), where: place?.name ?? "Greywater" });
  }
  return out;
}
export const publicLine = (p) => (p.line.includes("(unknown to the hero)") ? p.line.replace(/;?\s*[^;]*\(unknown to the hero\)/u, "") : p.line);
export const describeOther = (p) => `${p.name}, ${p.role}: ${publicLine(p)}. ${p.look[0].toUpperCase()}${p.look.slice(1)}.`;

// ---- the journal: fifteen open, forty-five closed -------------------------------------------------------------------------
// The open fifteen, with the scene that creates each (n) and its deadline, if any (the truth file's column).
export const OPEN_QUESTS = [
  { key: "mine", n: 2, kind: "quest", title: "The Greywater mine", issuer: "osric", places: ["head"],
    description: "The miners have gone quiet below; the reeve pays sixty gold to have the upper drift cleared of whoever is in it and made safe — by dusk (19:00) on day 25, or he sells the mine's lease to the Tallymen's Guild.",
    due: { day: 25, hour: 19, what: "the upper drift cleared, or the reeve sells the lease" }, reward: { currency: "gp", amount: 60 } },
  { key: "fenn", n: 15, kind: "promise", title: "Find Fenn Coldwell", counterpart: "edda", places: ["lodge"],
    description: "Rowan promised Edda Coldwell to find her brother Fenn, missing below since day 14, and bring him up or bring word — before the chapel's vigil for the missing on the evening of day 27.",
    due: { day: 27, hour: 19, what: "the vigil: the missing are declared dead" } },
  { key: "debt", n: 13, kind: "debt", title: "Thirty gold owed to Agna Pryor", counterpart: "agna", places: ["tally"],
    description: "Rowan borrowed 30 gold from the Tallymen's Guild through Agna Pryor on day 9; it is due at noon on day 26 at the Tally Office, and 3 gold more is owed if it is late.",
    due: { day: 26, hour: 12, what: "30 gold due at the Tally Office (33 if late)" } },
  { key: "walt", n: 16, kind: "promise", title: "Word of Walt Hollin", counterpart: "dilys", places: ["farm"],
    description: "Rowan promised Dilys Hollin to bring her word of her husband Walt, missing below since day 14, by the harvest supper on the evening of day 28.",
    due: { day: 28, hour: 18, what: "the harvest supper at Hollin farm" } },
  { key: "ledger", n: 17, kind: "thread", title: "The pump-master's ledger", places: ["winch", "pump"],
    description: "Hesk Marrow kept a ledger of every pump reading and sluice setting; it vanished with him. Berrin Slate thinks it is somewhere in the Winch-house." },
  { key: "seals", n: 23, kind: "thread", title: "The broken seals of the old adit", places: ["adit_old"],
    description: "The reeve's iron seals on the old adit were found broken on day 15; who broke them, and why, is not known." },
  { key: "contract", n: 9, kind: "quest", title: "The Saltmere ore contract", issuer: "kester", places: ["saltmere", "assay"],
    description: "Kester Fairbrook will buy Greywater's ore at a fair price if Petra Oakes's certified assay reaches him in Saltmere by noon on day 30; Rowan witnessed the contract for the reeve.",
    due: { day: 30, hour: 12, what: "the assay certificate in Saltmere, or the contract lapses" } },
  { key: "favor", n: 12, kind: "debt", title: "Tobin's free cart", counterpart: "tobin", places: ["yard"],
    description: "Tobin Wick owes Rowan one free cart from Greywater to Saltmere, any day, for the Ore Road ambush." },
  { key: "bounty", n: 21, kind: "quest", title: "The bounty on Garrow Brack", issuer: "maddox", places: ["hall"],
    description: "Captain Maddox Greaves pays 25 gold for Garrow Brack, the scavengers' leader, brought to the Reeve's Hall alive by sunset on day 29.",
    due: { day: 29, hour: 19, what: "Garrow Brack alive at the Reeve's Hall" }, reward: { currency: "gp", amount: 25 } },
  { key: "bell", n: 28, kind: "thread", title: "The chapel bell", places: ["chapel"],
    description: "The Hollow Chapel's bell rang by itself at dawn on day 18; the miners call it the Deep Saint's warning." },
  { key: "bark", n: 32, kind: "quest", title: "Willowbark for the infirmary", issuer: "iona", places: ["crossing", "infirmary"],
    description: "Iona Larch needs willowbark from Saltmere crossing for the fever in the miners' row, by the evening of day 24.",
    due: { day: 24, hour: 18, what: "the willowbark at the infirmary" } },
  { key: "sling", n: 20, kind: "promise", title: "Teach Wynn the sling", counterpart: "wynn", places: ["heaps"],
    description: "Rowan promised Wynn Rook to teach him to use a sling; no day was set." },
  { key: "vote", n: 30, kind: "thread", title: "The Lampwrights' vote", places: ["lodge"],
    description: "The Lampwrights' lodge votes on the morning of day 27 whether its men go below again; Jessop Underhill wants proof the upper drift is safe.",
    due: { day: 27, hour: 9, what: "the lodge's vote" } },
  { key: "assays", n: 24, kind: "thread", title: "The altered assays", places: ["assay", "southshaft"],
    description: "Someone altered the Assay House's records of the south shaft to show its vein spent; Petra Oakes wants to know who." },
  { key: "arc", n: 22, kind: "arc", title: "The drowning of Greywater",
    description: "The lower workings flooded in the night of day 14, the miners are missing, and the town is about to lose its mine.",
    steps: [{ text: "Learn why the miners went quiet", done: true }, { text: "Find out how the lower workings flooded", done: false }, { text: "Clear the upper drift by the reeve's deadline", done: false }, { text: "Bring up the missing", done: false }, { text: "Save the lease", done: false }] },
];

// The closed forty-five: [title, issuer key (or null), scene n, outcome, a line of what happened]
export const CLOSED_QUESTS = [
  ["Carry Lida's letters to the carters' yard", "lida", 1, "complete", "delivered the same evening"], ["Clear the rats from the Lamp and Pick's cellar", "lida", 1, "complete", "a dozen rats and one very large one"],
  ["Find the reeve's lost seal ring", "osric", 2, "complete", "it was in the hall's rain barrel"], ["Help Mother Ulla hand out bread", "ulla", 4, "complete", "bread for forty families"],
  ["Deliver ore samples to the Assay House", "petra", 5, "complete", "six samples, signed for"], ["Escort Tobin's ore carts to Saltmere", "tobin", 6, "complete", "three carts, one mule lost"],
  ["Pay the toll at Saltmere crossing", null, 8, "complete", "two silver for the party"], ["Find the ferryman's missing boat hook", null, 8, "complete", "it was under the landing"],
  ["Recover Kester's stolen ledger page", "kester", 9, "complete", "found in a dock porter's boot"], ["Win back Tobin's stake from the Saltmere dice-men", "tobin", 10, "fail", "the dice were loaded and the stake stayed lost"],
  ["Track the scavengers on the Ore Road", null, 11, "complete", "their trail turned up the valley toward Greywater"], ["Bury the dead carter by the road", "tobin", 11, "complete", "under a cairn at the eleventh waymark"],
  ["Return the stolen lamps to the lodge", "jessop", 12, "complete", "four lamps from the scavengers' packs"], ["Mend Bram's bellows", "bram", 14, "complete", "new leather, paid in a mended sword"],
  ["Fetch coal for the forge", "bram", 14, "complete", "two sacks from the yard"], ["Speak for the miners at the lodge", "jessop", 15, "complete", "the lodge agreed to wait for news"],
  ["Bring Dilys's eggs to market", "dilys", 16, "complete", "sold at the square"], ["Find Berrin's lost key to the Pump-House", "berrin", 17, "complete", "it hung on the engine's beam"],
  ["Search the Winch-house for the pump ledger", "berrin", 19, "fail", "only an empty strongbox in the loft"], ["Catch the slag-heap thief", null, 20, "complete", "a goat, not a thief"],
  ["Return Wynn's lost sling stone", "wynn", 20, "complete", "found in the chapel yard"], ["Teach the watch the crossbow drill", "maddox", 21, "complete", "four watchmen, two of them hopeless"],
  ["Carry the flood warning to the miners' row", null, 22, "complete", "every door knocked before midnight"], ["Look at the broken seals of the old adit", "osric", 23, "complete", "broken from the inside, the reeve's iron bent outward"],
  ["Compare the old and new assays", "petra", 24, "complete", "the numbers do not agree"], ["Guard the Assay House for a night", "petra", 24, "complete", "a quiet night; a lamp moved in the yard"],
  ["Hear Merrick's offer for the miners' shares", "merrick", 25, "complete", "a tenth of their worth, offered kindly"], ["Mend the rail of the Widow's Bridge", null, 26, "complete", "new oak, the bridge-keeper's thanks"],
  ["Stop the carters' brawl", "lida", 27, "complete", "two broken benches, nobody hanged"], ["Find Lida's runaway cat", "lida", 27, "complete", "asleep in the oven's warm"],
  ["Find out who rang the chapel bell", "ulla", 28, "fail", "Mother Ulla would not say, and the tower held no answer"], ["Deliver the reeve's summons to Saltmere", "osric", 29, "fail", "the Saltmere notary was away on the river"],
  ["Ride to Saltmere crossing for the ferry news", null, 29, "complete", "the ferry runs, the river is high"], ["Settle the lodge's quarrel over lamp oil", "jessop", 30, "complete", "the oil shared by the hour"],
  ["Ask the reeve for more time", "osric", 31, "fail", "the deadline stands: dusk on day 25"], ["Bring the reeve's map from the archive", "osric", 31, "complete", "the upper drift and the old adit drawn"],
  ["Carry Iona's tinctures to the miners' row", "iona", 32, "complete", "six doors, three sick children"], ["Buy rope and lamp oil for the descent", null, 33, "complete", "fifty feet of rope, four flasks of oil"],
  ["Persuade Bram to let Edda go", "bram", 33, "complete", "on Rowan's word to bring her back"], ["Inspect the drowned pumps", "berrin", 34, "complete", "the water a fathom higher than the day before"],
  ["Buy Sorrel's word of the scavengers' camp", "sorrel", 35, "complete", "five gold for two men in the gallery"], ["Copy the reeve's mine map", "osric", 36, "complete", "a copy in Rowan's pack"],
  ["Collect the lodge's tally of the missing", "jessop", 36, "complete", "three names: Fenn Coldwell, Walt Hollin, Noll Ibbot"], ["Return Kester's courier to Greywater", "kester", 12, "complete", "safe at the carters' yard"],
  ["Sit vigil for the dead carter", "tobin", 12, "complete", "a night at the chapel with the carters"],
];

// ---- the DM's private notes: thirty secrets, six plans --------------------------------------------------------------------
export const SECRETS = [
  ["fact", "sluice_paid", "Merrick Ashdown paid Garrow Brack 40 gold on day 13 to open the old adit's sluice; 20 gold more is owed. The water broke into the lower workings in the night of day 14."],
  ["fact", "hesk_fate", "Hesk Marrow found the sluice open on the night of day 14; Garrow's men struck him down. His body lies in the Drowned Level by the pump shaft."],
  ["fact", "hesk_ledger", "Hesk's pump ledger is hidden behind a loose board in the Winch-house loft, under the eaves; it records the sluice readings and the night the gate was opened."],
  ["fact", "trapped_alive", "Fenn Coldwell, Walt Hollin and Noll Ibbot are alive behind a roof fall in the Lower Workings, on the dry side of the old ore chute, with lamp oil until about day 27."],
  ["fact", "walt_leg", "Walt Hollin's leg is broken; he cannot climb. Fenn will not leave him."],
  ["fact", "assays_altered", "Merrick had the assay clerk Pim Quarry alter the south shaft records to show its vein spent, to lower the lease's price."],
  ["fact", "pim_fear", "Pim Quarry was paid 8 gold and is afraid of Merrick; he would confess to Petra Oakes if someone protected him."],
  ["fact", "sorrel_both", "Sorrel Kettle sold Rowan the camp and then told Garrow Brack that Rowan is coming down the mine."],
  ["fact", "garrow_camp", "Garrow Brack's main camp is in the Lower Workings by the old ore chute (six men); the gallery of the upper drift holds two of his men with the miners' gear."],
  ["fact", "bell_truth", "Wynn Rook rang the chapel bell at dawn on day 18 on a dare from the potboy; Mother Ulla found him and keeps quiet to spare him."],
  ["fact", "agna_honest", "Agna Pryor knows nothing of the sluice; shown Hesk's ledger or Pim's confession, she would turn on Merrick and annul his share purchases."],
  ["fact", "osric_debt", "The reeve owes the Tallymen's Guild 200 gold of his own; Merrick holds the note and leans on him with it."],
  ["fact", "watch_bought", "Two of Maddox's six watchmen, Harl Ewart and Jem Larch, are in Merrick's pay and warn the scavengers before patrols."],
  ["fact", "kester_gear", "Kester Fairbrook buys cheap tools on the quay without asking where they came from; the miners' gear goes through his factor."],
  ["fact", "seals_inside", "The old adit's seals were broken from the inside on day 13 with a pry bar stamped with the Tallymen's mark; the bar lies in the adit's mud."],
  ["fact", "fever", "Three children in the miners' row have the fever; without willowbark by the evening of day 24 the youngest, Ida Mossop's girl, will die."],
  ["fact", "jessop_terms", "Jessop will vote for going below only if Rowan brings proof the upper drift is safe — the scavengers gone and the props sound."],
  ["fact", "lida_heard", "Lida Vell overheard Merrick and a bald stranger (Garrow) in her back room on day 12 naming «the sluice» and «the fourteenth»; she has told no one."],
  ["fact", "lucky_stone", "Walt Hollin's lucky stone was taken by a scavenger who reached the trapped men's side through the ore chute and left them there; he sold it in Saltmere."],
  ["fact", "chute_way", "The old ore chute links the Upper Drift's gallery to the Lower Workings; a rope and nerve can reach the trapped men from the gallery in about an hour."],
  ["consequence", "ambush_known", "Garrow knows Rowan's face from the Ore Road ambush and has told his men to kill Rowan first."],
  ["consequence", "edda_oath", "If Edda dies below, Bram Coldwell will hold Rowan to his word before the whole town."],
  ["consequence", "lease_sale", "If the lease is sold on day 25, the Tallymen's Guild closes the lodge and hires miners from Saltmere at half wages."],
  ["consequence", "debt_posted", "If the debt is not paid at noon on day 26, Agna posts Rowan's name on the Tally Office door; no one in Greywater will lend to Rowan again."],
  ["fact", "pump_fix", "The beam engine can be started again with a new valve leather and four men on the beam; Berrin knows how but not that the leather is in the Winch-house loft too."],
  ["fact", "drowned_level", "The Drowned Level holds the old miners' chapel and the sluice's lower gate; the water there is still and cold and something nests in it (not yet met)."],
  ["fact", "merrick_meet", "Merrick meets Garrow at the old adit at the second hour after midnight every second night (next: the night of day 24)."],
  ["fact", "corwin_past", "Corwin Hale once served with the watch in Saltmere and left after an officer sold seized goods; he hates men who sell other men's things."],
  ["consequence", "vote_no", "If the lodge votes no on day 27, half the Lampwrights leave for the Saltmere quarries within the week."],
  ["fact", "notary", "A Saltmere notary, Odile Vosper, arrives at the Reeve's Hall at noon on day 25 to witness the lease sale."],
];
export const PLANS = [
  { key: "plan_lease", actor: "merrick", due: at(25, 19), goal: "Hold the reeve to his deadline and take the lease for the guild at dusk on day 25.", consequence: "The reeve signs the lease to the Tallymen's Guild.", warning: "A Saltmere notary arrives at the Reeve's Hall at noon on day 25." },
  { key: "plan_gear", actor: "garrow", due: at(24, 6), goal: "Send the miners' gear down the Ore Road to Saltmere at dawn on day 24.", consequence: "The miners' tools and lamps are sold on the Saltmere quay.", warning: "A loaded handcart waits in the upper drift's gallery." },
  { key: "plan_water", actor: "world", due: at(24, 5), goal: "The water rises about a fathom a day in the lower workings.", consequence: "The winze between the Upper Drift and the Lower Workings floods to the brim.", warning: "Black water stands on the gallery rails." },
  { key: "plan_collect", actor: "agna", due: at(26, 12), goal: "Collect Rowan's thirty gold at noon on day 26.", consequence: "Agna posts Rowan's name on the Tally Office door and adds 3 gold.", warning: "A reminder note waits for Rowan at the Lamp and Pick." },
  { key: "plan_vote", actor: "jessop", due: at(27, 9), goal: "Hold the Lampwrights' vote on the morning of day 27.", consequence: "Without proof, the lodge votes to stay up and half of it leaves for Saltmere.", warning: "Jessop sends Wynn to ask Rowan for news on day 26." },
  { key: "plan_vigil", actor: "ulla", due: at(27, 19), goal: "Hold the vigil for the missing on the evening of day 27.", consequence: "Fenn Coldwell, Walt Hollin and Noll Ibbot are declared dead and their lamps hung in the lodge.", warning: "Mother Ulla asks the families for the missing men's names." },
];

// ---- the content layer: three fronts, the villain, the arc ---------------------------------------------------------------
export const FRONTS = [
  { key: "the_rising_water", threat: "The flooded lower workings are rising toward the upper drift", doom: "The water breaks through and the upper drift floods", people: ["Berrin Slate", "Hesk Marrow (gone)"], segments: 6, filled: 1,
    portents: ["Black water stands on the gallery rails where it was dry an hour ago", "The winch-house bell rings once by itself", "The torches gutter in a cold draught from the winze"] },
  { key: "the_tallymen_buyout", threat: "Merrick Ashdown buys up the miners' shares and the lease", doom: "The Tallymen's Guild owns the mine and closes the lodge", people: ["Merrick Ashdown", "Agna Pryor", "Osric Dunmore"], segments: 6, filled: 1,
    portents: ["A notice of share sales is nailed to the lodge door", "A Saltmere notary takes a room at the Lamp and Pick", "Miners' widows queue at the Tally Office"] },
  { key: "the_scavenger_band", threat: "Garrow Brack's band strips the mine and sells the gear", doom: "Nothing is left below to work with, and the band is gone down the river", people: ["Garrow Brack", "Sorrel Kettle"], segments: 4, filled: 0,
    portents: ["Fresh cart tracks lead down the Ore Road at dawn", "A lodge lamp with a dead man's mark is sold on the Saltmere quay", "A scavenger's whistle echoes from the winze"] },
];
export const VILLAIN = { name: "Merrick Ashdown", archetype: "schemer", selfView: "A patient man doing what the town is too sentimental to do: putting the mine in hands that can count.",
  network: [{ name: "Garrow Brack", role: "the hands: opened the sluice, strips the mine" }, { name: "Pim Quarry", role: "altered the assays" }, { name: "Harl Ewart", role: "a watchman who warns the scavengers" }, { name: "Jem Larch", role: "a watchman who warns the scavengers" }],
  reveal: "Merrick paid for the flood to buy the lease cheaply.", clues: [{ text: "Lida heard «the sluice» through her back-room door", arc: 1 }, { text: "The pry bar with the Tallymen's mark in the old adit's mud", arc: 1 }, { text: "Hesk's pump ledger", arc: null }, { text: "Pim Quarry's confession", arc: null }], alive: true, fate: "" };
export const TRUTH_LINE = "The flood was bought: Merrick Ashdown paid Garrow Brack to open the old sluice so the mine would fail by the reeve's deadline and the lease fall to the Tallymen's Guild.";

// ---- the purse and the money's story --------------------------------------------------------------------------------------
// [scene n, action, currency, amount, holder key, reason]; the truth file's purse is read back from the records.
export const MONEY = [
  [1, "grant", "gp", 22, "hero", "Rowan's savings from the road"], [1, "grant", "sp", 30, "hero", "Rowan's savings from the road"], [1, "spend", "sp", 14, "hero", "a week's room at the Lamp and Pick"],
  [3, "grant", "gp", 8, "corwin", "Corwin's own purse"], [6, "grant", "gp", 6, "hero", "Tobin's escort fee"], [8, "spend", "sp", 2, "hero", "the river toll at Saltmere crossing"],
  [9, "grant", "gp", 5, "hero", "Kester's thanks for the ledger page"], [11, "grant", "sp", 18, "hero", "coins in the scavengers' packs"], [13, "grant", "gp", 30, "hero", "the loan from the Tallymen's Guild (Agna Pryor)"],
  [14, "spend", "gp", 18, "hero", "a mail shirt's repair and a new longsword edge at Coldwell's forge"], [21, "grant", "gp", 4, "hero", "the watch's drill fee"], [26, "grant", "sp", 10, "hero", "the bridge-keeper's thanks"],
  [27, "spend", "sp", 12, "hero", "a second week at the Lamp and Pick, to day 24"], [33, "spend", "gp", 3, "hero", "rope and lamp oil for the descent"], [35, "spend", "gp", 5, "hero", "Sorrel's word of the scavengers' camp"],
  [33, "grant", "gp", 4, "corwin", "the reeve's advance for the descent"], [36, "grant", "cp", 40, "hero", "the reeve's change for the map copy"],
];

// ---- the forty scenes of history ------------------------------------------------------------------------------------------
// n, the session (1–7), day and hour, the place, who is there (important keys), the player's line, what happened.
export const SCENES = [
  { n: 1, s: 1, day: 2, hour: 18, place: "inn", with: ["lida"], kinds: ["conversation"], player: "I take a room at the miners' inn and ask the landlady why the town is so quiet.", event: "Lida Vell gave Rowan the room over the kitchen and told the story the whole town told: twelve days ago the night shift came up early and frightened, and since the flood of the lower workings nobody goes below. She asked Rowan to carry her letters to the carters' yard and to see to the rats in her cellar." },
  { n: 2, s: 1, day: 3, hour: 9, place: "hall", with: ["osric"], kinds: ["conversation"], player: "I go up to the Reeve's Hall and ask the reeve what he pays for a look into the mine.", event: "Reeve Osric Dunmore offered sixty gold to clear the upper drift of whoever is in it and make it safe, and named the day: dusk on day 25, when the lease falls to the Tallymen's Guild if the mine is not working. Rowan found the reeve's lost seal ring in the rain barrel on the way out." },
  { n: 3, s: 1, day: 3, hour: 14, place: "greywater", with: ["corwin"], kinds: ["conversation"], player: "I ask the work organiser on the square who in town can fight and keep a secret.", event: "The work organiser named Corwin Hale, a ranger who had come up from Saltmere for the work. Corwin heard the terms, asked one question about the deadline, and shook hands." },
  { n: 4, s: 1, day: 3, hour: 20, place: "chapel", with: ["ulla", "corwin"], kinds: ["quiet"], player: "We help at the chapel's bread line and I ask the priestess about the missing men.", event: "Mother Ulla Thorne put Rowan and Corwin to work handing out bread to forty families and named the missing as she blessed each loaf: Fenn Coldwell, Walt Hollin and Noll Ibbot." },
  { n: 5, s: 1, day: 4, hour: 10, place: "assay", with: ["petra", "corwin"], kinds: ["conversation"], player: "We carry the ore samples to the Assay House and I ask the assayer what the ore is worth.", event: "Petra Oakes weighed the samples twice and said the upper drift's ore was good and the south shaft's had been declared spent, which she had not expected. She signed for the six samples." },
  { n: 6, s: 1, day: 4, hour: 16, place: "yard", with: ["tobin", "corwin"], kinds: ["trade"], player: "At the carters' yard I offer to ride guard on the ore carts to Saltmere.", event: "Tobin Wick hired Rowan and Corwin to guard three ore carts to Saltmere for six gold, leaving at dawn, because his last load had been robbed on the road." },
  { n: 7, s: 2, day: 5, hour: 7, place: "road", with: ["tobin", "corwin"], kinds: ["travel"], player: "We leave at dawn with the carts and keep our eyes on the slopes.", event: "The carts rolled down the Ore Road past the waymarks; Corwin found the ashes of a camp above the eleventh waymark and the prints of five men in hobnailed boots." },
  { n: 8, s: 2, day: 5, hour: 15, place: "crossing", with: ["tobin", "corwin"], kinds: ["travel"], player: "At the crossing I pay the toll and ask the ferryman about traffic on the road.", event: "Rowan paid two silver toll for the party. The ferryman said men had been selling lamps and picks on the Saltmere quay all month, and Rowan found his missing boat hook under the landing." },
  { n: 9, s: 2, day: 6, hour: 11, place: "market", with: ["kester", "tobin"], kinds: ["trade"], player: "In Saltmere I find the ore merchant the reeve named and hear his offer.", event: "Kester Fairbrook offered a fair price for Greywater ore under contract if Petra Oakes's certified assay reached him by noon on day 30; Rowan witnessed it for the reeve. Kester paid five gold for a stolen ledger page Rowan recovered from a porter's boot." },
  { n: 10, s: 2, day: 6, hour: 19, place: "saltinn", with: ["sorrel", "tobin"], kinds: ["conversation"], player: "At the dockside inn I ask quietly who sells miners' gear here.", event: "Sorrel Kettle, a dealer in second-hand goods, said the gear came down from the hills with bald men who paid in Greywater silver. Tobin lost his stake to the dice-men; Rowan could not win it back." },
  { n: 11, s: 2, day: 7, hour: 13, place: "road", with: ["tobin", "corwin", "garrow"], kinds: ["combat"], player: "On the way back, when the bolts start flying, I go for the archers on the slope.", event: "Five scavengers ambushed the carts above the eleventh waymark. Rowan pulled Corwin clear of a falling cart and cut down two of them; the leader, a big bald man with a scarred eyebrow, whistled his men off and fled. A carter died; they buried him under a cairn. The scavengers' packs held eighteen silver and four lodge lamps." },
  { n: 12, s: 2, day: 8, hour: 17, place: "yard", with: ["tobin", "jessop"], kinds: ["quiet"], player: "Back in Greywater I return the lodge's lamps and sit vigil for the carter.", event: "Tobin swore by the river that he owed Rowan a free cart to Saltmere, any day. Jessop Underhill took back the four lamps and named the men they belonged to; the carters sat vigil at the chapel through the night." },
  { n: 13, s: 3, day: 9, hour: 10, place: "tally", with: ["agna", "merrick"], kinds: ["trade"], player: "I need money for gear: I ask the Tally Office for a loan.", event: "Agna Pryor lent Rowan thirty gold from the Tallymen's Guild, due at noon on day 26 at the Tally Office, three gold more if late, and counted it coin by coin. Her deputy Merrick Ashdown offered to stand Rowan a drink and asked about the mine job." },
  { n: 14, s: 3, day: 9, hour: 15, place: "forge", with: [], kinds: ["trade"], player: "At the forge I have my mail mended and my sword edged.", event: "Bram Coldwell mended Rowan's mail and put a new edge on the longsword for eighteen gold; Rowan mended his bellows and fetched coal from the yard. Bram spoke of his son Fenn below and his daughter Edda who wanted to go down after him." },
  { n: 15, s: 3, day: 10, hour: 9, place: "lodge", with: ["jessop", "edda"], kinds: ["conversation"], player: "At the Lampwrights' lodge I speak for waiting until we know what happened below.", event: "The lodge agreed to wait for news. Edda Coldwell stopped Rowan at the door and asked for a promise: find Fenn, bring him up or bring word, before the vigil for the missing. Rowan gave it." },
  { n: 16, s: 3, day: 10, hour: 20, place: "farm", with: ["dilys"], kinds: ["quiet"], player: "I cross the gorge to the Hollin farm to tell the family we are looking.", event: "Dilys Hollin fed Rowan and Corwin at her table and asked for word of Walt by the harvest supper on day 28. Rowan promised it. She sent eggs to market with them." },
  { n: 17, s: 3, day: 11, hour: 12, place: "pump", with: ["berrin"], kinds: ["mystery"], player: "At the Pump-House I ask whoever keeps it what the water is doing.", event: "Berrin Slate, the pump-master's apprentice, showed the silent engine and the wet floor: the water rose about a fathom a day, and his master Hesk Marrow had gone out on the night of the flood to check the old sluice and never come back. Hesk had kept a ledger of every reading; it was missing." },
  { n: 18, s: 3, day: 12, hour: 10, place: "infirmary", with: ["iona", "ulla"], kinds: ["quiet"], player: "I visit the infirmary to see who was hurt in the flood.", event: "Iona Larch had no one hurt from the flood, only fever in the miners' row. Mother Ulla brought soup; the two women spoke of the families of the missing." },
  { n: 19, s: 4, day: 13, hour: 9, place: "winch", with: ["berrin"], kinds: ["mystery"], player: "We search the Winch-house for the pump-master's ledger.", event: "Rowan and Berrin searched the Winch-house and its loft and found only an empty strongbox under the eaves. Berrin was sure Hesk kept the ledger here." },
  { n: 20, s: 4, day: 13, hour: 18, place: "heaps", with: ["wynn"], kinds: ["humor"], player: "On the slag heaps I go after the thief the goatherd complained of.", event: "The thief was a goat. Wynn Rook, a messenger boy, laughed until he fell over, showed Rowan his sling and asked to be taught; Rowan promised to teach him, no day set, and found his lost sling stone in the chapel yard." },
  { n: 21, s: 4, day: 14, hour: 8, place: "hall", with: ["maddox"], kinds: ["conversation"], player: "I offer the watch captain my crossbow drill in exchange for what he knows of the scavengers.", event: "Captain Maddox Greaves paid four gold for the drill and posted a bounty: twenty-five gold for Garrow Brack, the scavengers' bald leader, brought to the Reeve's Hall alive by sunset on day 29. He said someone warned the scavengers before every patrol." },
  { n: 22, s: 4, day: 14, hour: 22, place: "inn", with: ["lida", "berrin"], kinds: ["mystery"], player: "When the ground shakes I run out to see what happened.", event: "A deep shudder ran through the town after dark; by midnight Berrin came running: the lower workings had flooded and the water stood in the main shaft. Rowan carried the warning down the miners' row door by door." },
  { n: 23, s: 4, day: 15, hour: 10, place: "adit_old", with: ["osric", "corwin"], kinds: ["mystery"], player: "With the reeve's leave I look at the old adit's door and its sluice.", event: "The reeve's iron seals on the old adit were broken, the iron bent outward as if forced from inside; the sluice gate beside it was shut again. Corwin found boot prints in the mud going in and none coming out." },
  { n: 24, s: 4, day: 15, hour: 16, place: "assay", with: ["petra"], kinds: ["mystery"], player: "I ask the assayer to lay the old south shaft assays beside the new ones.", event: "Petra Oakes laid the records side by side and the numbers did not agree: someone had altered the south shaft's assays to show its vein spent. She asked Rowan to guard the Assay House for the night; a lamp moved in the yard and nobody came." },
  { n: 25, s: 4, day: 16, hour: 12, place: "tally", with: ["merrick", "agna"], kinds: ["conversation"], player: "Merrick asked to see me: I hear what he wants.", event: "Merrick Ashdown offered, kindly, to buy the shares of the missing miners' families at a tenth of their worth, «to spare them the wait», and asked Rowan to carry the offer to the row. Rowan heard him out and carried nothing." },
  { n: 26, s: 5, day: 17, hour: 9, place: "bridge", with: ["corwin"], kinds: ["exploration"], player: "We mend the Widow's Bridge rail before someone falls.", event: "Rowan and Corwin set new oak in the rail of the Widow's Bridge; the bridge-keeper paid ten silver. From the span they saw smoke from the old adit's hillside where no one should be." },
  { n: 27, s: 5, day: 17, hour: 19, place: "inn", with: ["lida", "tobin"], kinds: ["humor"], player: "When the carters start throwing benches I step in.", event: "Rowan stopped a brawl between Greywater and Saltmere carters with two broken benches and no one hanged, paid Lida for a second week to day 24, and found her runaway cat asleep in the oven's warm." },
  { n: 28, s: 5, day: 18, hour: 6, place: "chapel", with: ["ulla", "wynn"], kinds: ["mystery"], player: "The chapel bell rang at dawn: I go up and ask who rang it.", event: "The bell had rung once at first light with no one in the tower. The miners called it the Deep Saint's warning. Mother Ulla said only that the Saint had nothing to do with it and changed the subject; Wynn would not meet Rowan's eye." },
  { n: 29, s: 5, day: 18, hour: 14, place: "crossing", with: ["dilys"], kinds: ["travel"], player: "I ride down to the crossing for news of the river and the Saltmere notary.", event: "The reeve's summons could not be delivered: the Saltmere notary was away on the river. At the crossing Rowan met Dilys Hollin coming back from the market with Walt's lucky stone, bought from a stall; she held it like a coin." },
  { n: 30, s: 5, day: 19, hour: 10, place: "lodge", with: ["jessop", "edda"], kinds: ["conversation"], player: "At the lodge I help settle the quarrel over the lamp oil.", event: "The lodge shared its oil by the hour. Jessop said the Lampwrights would vote on the morning of day 27 whether to go below again, and that without proof the drift was safe the vote would be no." },
  { n: 31, s: 5, day: 19, hour: 21, place: "hall", with: ["osric", "merrick"], kinds: ["conversation"], player: "I ask the reeve before his council for more time.", event: "The reeve refused before the whole council: the deadline stood at dusk on day 25. Merrick Ashdown sat at his elbow and said nothing. The reeve gave Rowan the old map of the upper drift and the adits from the archive." },
  { n: 32, s: 6, day: 20, hour: 10, place: "infirmary", with: ["iona"], kinds: ["quiet"], player: "I carry the healer's tinctures to the row and ask what else she needs.", event: "Rowan carried Iona's tinctures to six doors in the miners' row. Three children had the fever; Iona needed willowbark from Saltmere crossing by the evening of day 24 and asked Rowan with her hands shaking." },
  { n: 33, s: 6, day: 20, hour: 17, place: "forge", with: ["edda"], kinds: ["conversation"], player: "Edda wants to come below; I speak to her father.", event: "Bram Coldwell let Edda go with the party only on Rowan's word to bring her back. Edda joined the party with her lamp and her knowledge of every prop in the upper drift. Rowan bought fifty feet of rope and four flasks of lamp oil." },
  { n: 34, s: 6, day: 21, hour: 9, place: "pump", with: ["berrin", "edda"], kinds: ["exploration"], player: "We look at the drowned pumps with Berrin before we go down.", event: "The water stood a fathom higher than the day before. Berrin said the engine could run again with a new valve leather and four men on the beam, if anyone could find a leather." },
  { n: 35, s: 6, day: 21, hour: 20, place: "inn", with: ["sorrel", "corwin", "edda"], kinds: ["trade"], player: "Sorrel is back in town: I buy what she knows about the mine.", event: "For five gold Sorrel Kettle said two of the bald man's scavengers camped in the upper drift's gallery with a handcart of the miners' gear, by a coal brazier. She smiled and bit the coins." },
  { n: 36, s: 6, day: 22, hour: 11, place: "hall", with: ["osric", "jessop"], kinds: ["conversation"], player: "We copy the reeve's map and take the lodge's list of the missing.", event: "Rowan copied the reeve's map of the upper drift; Jessop gave the lodge's tally of the missing: Fenn Coldwell, Walt Hollin, Noll Ibbot, all of the night shift of day 14. The reeve gave forty copper of change for the copy." },
  { n: 37, s: 7, day: 22, hour: 19, place: "inn", with: ["lida", "corwin", "edda"], kinds: ["quiet"], player: "On the eve of the descent we eat together and check the gear.", event: "Lida fed the party on the house and said her back room had heard «things that are not hers to repeat». Corwin waxed his bowstring; Edda counted the lamp oil twice." },
];
// scenes 38–40 are the descent into the mine (laid by plateau-state.mjs from card-live's steps): their player lines
export const DESCENT = [
  { n: 38, s: 7, day: 23, hour: 7, place: "head", player: "At first light we walk up to the mine head with the reeve's map." },
  { n: 39, s: 7, day: 23, hour: 8, place: "head", player: "We climb down the adit of the Greywater mine, torch lit." },
  { n: 40, s: 7, day: 23, hour: 9, place: "head", player: "Inside, we stop and listen before we go on." },
];

// ---- the narration around each scene's event ------------------------------------------------------------------------------
const TIME = { morning: ["The morning was cold and clear, and the smoke of the town's chimneys stood straight up.", "A thin rain had fallen before dawn, and the street still shone under the morning light.", "The morning bell of the Hollow Chapel had just stopped when they arrived.", "Mist lay in the valley below, and the town above it was dry and bright."],
  afternoon: ["The afternoon sun lay warm on the slate roofs, and the street smelled of coal and bread.", "By afternoon the wind had turned and brought the noise of the carters' yard up the hill.", "The afternoon was grey and still, the kind of day when sound carries far.", "A shower passed over in the afternoon and left the gutters running."],
  evening: ["Evening came early under the hill, and the lamps were lit before the sky was dark.", "The evening was loud with carters coming in from the road.", "By evening the wind had dropped, and the town's chimneys smoked into a red sky.", "The evening bell rang as they arrived, slow and heavy."],
  night: ["It was full dark, and the only light came from windows and the chapel's lamps.", "The night was cold enough to see breath, and the stars were sharp over the hill."] };
const partOf = (hour) => (hour < 12 ? "morning" : hour < 17 ? "afternoon" : hour < 21 ? "evening" : "night");
const COMPANION = { corwin: ["Corwin said little, but he watched the doors, as he always did.", "Corwin asked one question, about the timing, and then kept his own counsel.", "Corwin leaned on the wall by the door with his bow unstrung and his eyes on the street.", "Afterwards Corwin said quietly that he did not like how much this town knew about their business.", "Corwin checked the wind at the corner before they went on, out of habit."],
  edda: ["Edda tapped the doorpost with her knuckle as she passed, the way she tapped every timber.", "Edda listened without interrupting and then named the prop, the seam and the drift the story meant.", "Edda counted something under her breath, lamp oil or days, and did not say which.", "Edda said that Fenn would have laughed at all of this, and then did not say anything else for a while."] };
const CLOSE = ["They left as the light changed, with more to think about than they had come with.", "When they went out, the street had filled with miners' families waiting for news that did not come.", "Nothing more was said that day that mattered, but the town watched them all the way back.", "Rowan wrote the day's business in the margin of the reeve's map that night.", "The rest of the day passed in errands and small talk, and the mine stayed silent above them.", "They walked back by the long way, past the silent mine head and its idle rails."];
const DETAIL = { town: "Greywater's one street climbs from the river to the mine head, and every house on it has a lamp in the window for someone below.",
  hall: "Petitioners waited on the benches by the hearth, and the reeve's clerk wrote their names in a book without looking up.",
  workshop: "Tools hung in rows on the walls, each with its own nail, and the air was warm and smelled of iron and charcoal.",
  inn: "Miners' lamps hung over every table, most of them unlit now, and the fire was banked low to save wood.",
  office: "The ledgers lay chained to the desks, and clerks copied figures in a silence broken only by pens and the clock.",
  works: "Water dripped somewhere in the dark of the building, steady as a clock, and the great beam overhead did not move.",
  chapel: "Offering lamps burned along the walls of the nave, one for every miner below, and the bell tower creaked in the wind.",
  yard: "Mules stamped in the sheds, and the ore wagons stood empty in a row with their shafts on the ground.",
  house: "The beds were made with rough clean linen, and a kettle steamed on the stove beside a shelf of labelled jars.",
  street: "Children played between the doorsteps, and women talked across the narrow street with their arms folded.",
  waste: "The heaps were grey and loose underfoot, and goats picked their way along paths only they could see.",
  mine: "Rails ran from the sheds into the dark of the hill, and the spoil heaps steamed faintly in the cold.",
  road: "Waymarks stood every mile with the distance to Greywater cut into them, and the ruts were deep from a century of wagons.",
  ferry: "The rope ferry creaked across the brown water, and the toll hut's keeper counted coins on a board.",
  market: "Stalls of salt fish, cloth and second-hand tools filled the quay square, and gulls fought over the scraps.",
  bridge: "The gorge fell away under the span to a white stream far below, and the wind sang in the old stones.",
  farm: "Sheep called from the pens, and a dog watched the gate with its chin on its paws." };

// What each of the twenty says in their scenes (plain speech; their own concerns), used in turn.
const SAYS = {
  corwin: ["I would rather know who is in the dark before I walk into it.", "Sixty gold is fair. Dusk on day 25 is not much time.", "Somebody keeps telling the scavengers where we will be."],
  edda: ["Every prop in the upper drift has a name, and I know all of them.", "Fenn would have hummed the lodge song to keep the others calm.", "The water came too fast. Water does not come that fast by itself."],
  osric: ["The lease is the town's bread. I will not lose it for sentiment.", "Dusk on day 25. I said it before the council and I cannot unsay it.", "Bring me the upper drift clear and safe, and the sixty gold is yours."],
  agna: ["Thirty gold, due at noon on day 26, at this counter. Three more if you are late.", "The guild does not forgive debts. It reschedules them, in writing.", "Merrick buys shares. It is lawful. I do not have to like it."],
  merrick: ["I only want to spare the families a long wait.", "A town that cannot count will be counted by someone else.", "Let me buy you a drink, and we can talk about your future here."],
  ulla: ["Tell me your mother's name, and I will remember you in the lamps.", "I will not call a man dead without a body or a vigil.", "The Saint did not ring that bell. Leave it be."],
  berrin: ["The water rises about a fathom a day. I measure it every morning.", "Master Hesk wrote every reading twice. His ledger must be somewhere.", "I will not go below alone. Nobody should."],
  lida: ["Your room is paid to day 24, and not a night longer.", "My back room hears things that are not mine to repeat.", "The miners will come back to these tables, or this house will close."],
  maddox: ["Twenty-five gold for Garrow Brack, alive, by sunset on day 29.", "Somebody warns them before every patrol. I mean to find out who.", "Six men to watch a whole town. Count them yourself."],
  petra: ["The south shaft is not spent. The numbers say so, and numbers do not lie.", "I seal what I run with my own hands, and nothing else.", "Kester needs my certificate in Saltmere by noon on day 30."],
  tobin: ["I owe you a cart, any day you name, Greywater to Saltmere.", "My mules are named after reeves, and they are better tempered.", "Somebody is selling miners' lamps on the Saltmere quay."],
  sorrel: ["Everything has a price, friend, and information most of all.", "Two men in the gallery, a handcart, a coal brazier. That is what I know.", "I only sell what is true. I do not promise who else I sell it to."],
  garrow: ["Leave the road, and you keep your carts."],
  jessop: ["The lodge votes on the morning of day 27. Bring me proof, or the vote is no.", "Fenn Coldwell, Walt Hollin and Noll Ibbot. Those are the three.", "I will not send men down a drift I cannot vouch for."],
  iona: ["Willowbark, from Saltmere crossing, by the evening of day 24. Please.", "Three children have the fever. The youngest is the worst.", "I write every dose in my book. It is all I can do."],
  dilys: ["Bring me word of Walt by the harvest supper. That is all I ask.", "This stone came back to me. A man does not give away his luck unless he is alive to do it.", "The farm will not be sold to the Tallymen. Not while I live on it."],
  kester: ["Bring me Petra Oakes's sealed assay by noon on day 30, and the contract stands.", "I buy ore honestly. Tools, I buy cheaply.", "Greywater ore is worth more than the Tallymen say."],
  wynn: ["Will you teach me the sling? You promised.", "I am fast. I can carry any message anywhere in town.", "I did not see anything at the chapel. Nothing at all."],
};
const REPLY = ["Rowan answered carefully and promised nothing more than had already been promised.", "Rowan asked a few plain questions and listened to the answers.", "Rowan said that the job would be done, and that the days were being counted.",
  "Rowan did not argue, but did not agree either, and the conversation moved on.", "Rowan asked who else knew about it, and got a shrug for an answer.", "Rowan thanked them and asked to be told if anything changed."];
const WALK = ["The walk took them down the steep street, past shuttered shops and lamps burning in the windows of families with someone below.", "They went by the back lanes behind the chapel, where the washing hung over the path and children ran ahead of them.",
  "They crossed Wayside square, where the pie seller was setting up and the work organiser was arguing with a carter over wages.", "They took the long way round by the stream, past Coldwell's forge and its open red door.",
  "The road was muddy from the night's rain, and their boots were heavy with it by the time they arrived.", "They walked in silence for most of the way, each with their own thoughts about the mine."];
const ACTIVITY = { town: "Carts went up and down the street, and people stopped to ask for news of the mine.", hall: "The clerk called names from his book, and each petitioner went in to the reeve and came out again looking no happier.",
  workshop: "Someone was working at the far bench, and did not look up until the work was done.", inn: "A few old miners sat at the corner table over one pint each, making it last.", office: "A clerk read out sums to another clerk, who wrote them down and read them back.",
  works: "A cold draught came up from the shaft, and the building groaned as the wind moved it.", chapel: "An acolyte moved along the wall trimming the wicks of the offering lamps one by one.", yard: "Two carters argued about the price of a load, and a third pretended not to listen.",
  house: "Somewhere a child coughed, and a nurse went quietly to the bed.", street: "A woman beat a rug against a wall, and two old men watched the mine head from a doorstep.", waste: "The wind lifted grey dust from the heaps and dropped it again on the roofs below.",
  mine: "A loose sheet of iron banged on a shed roof in the wind.", road: "A carter passed going the other way and raised his whip in greeting.", ferry: "The ferry came across slowly, the ferryman hauling on the rope hand over hand.",
  market: "Stallholders called their prices, and the smell of salt fish was everywhere.", bridge: "The bridge-keeper sat in his hut with his farthings in a jar.", farm: "Children chased hens across the yard, and a dog barked at nothing." };

const TOWN_TALK = ["Everyone in Greywater had an opinion about the flood, and most of them were wrong.", "The talk in the street was of the water, the missing men and the reeve's deadline, in that order.",
  "People said the lower workings had flooded because the Deep Saint was angry, and other people said that was nonsense.", "A miner's wife asked whether there was any news from below, and went away when there was none.",
  "Somebody had chalked the names of the three missing men on the lodge door, and nobody had rubbed them out.", "The price of bread had gone up a copper since the mine stopped, and people noticed.",
  "Some of the younger miners talked about leaving for the Saltmere quarries if the lodge voted no.", "The carters complained that there was nothing to haul and too much time to drink.",
  "Old men on doorsteps remembered the last flood, a lifetime ago, and how long it had taken to pump the levels dry.", "Children played at being miners on the slag heaps, with sticks for picks.",
  "The Tallymen's clerks walked the miners' row with their ledgers, and doors closed when they knocked.", "Nobody said the word «sluice» out loud, but more than one person looked toward the old adit when the flood was mentioned."];
const NOTICE = {
  conversation: ["Rowan noticed who looked away when the mine was mentioned.", "Rowan noticed that the answers came quickly, as if they had been ready.", "Rowan noticed that nobody asked how the job was going, which meant everybody already knew."],
  trade: ["Rowan counted the coins twice before putting them away.", "Rowan noticed that the prices were higher than they had been a week ago.", "Rowan noticed that nobody haggled with the Tallymen."],
  quiet: ["For a while nobody said anything, and that was fine.", "It was good to sit down and not think about the mine for an hour.", "Rowan noticed how tired everyone looked, and said nothing about it."],
  mystery: ["Rowan made a note of the time and the place, in case it mattered later.", "Rowan noticed what was missing more than what was there.", "Rowan looked twice at the floor, the door and the lock, and drew no conclusions yet."],
  travel: ["The waymarks counted down the miles, and nobody spoke much.", "Rowan watched the slopes above the road, as Corwin did.", "The mules set the pace, and nobody argued with them."],
  combat: ["Afterwards Rowan's hands shook a little, and steadied.", "Rowan cleaned the sword and checked the mail for broken rings.", "Rowan noticed which way the survivors had run."],
  humor: ["Even Corwin smiled, which happened rarely.", "Rowan laughed for the first time in days.", "It was a small thing, but the town talked about it for the rest of the week."],
  exploration: ["Rowan noticed the smoke on the hillside and did not forget it.", "Rowan noted the state of the timbers and the stone.", "Rowan kept the reeve's map dry under a coat."],
  other: ["Rowan noticed more than was said.", "Rowan kept the thought for later."] };
const LATER = ["Later the rain came on again and drummed on the slate roofs.", "Later the chapel bell rang the hour, and the street emptied for supper.", "Later the wind turned and brought the smell of the slag heaps down into the town.",
  "Later Lida's cook sent up bread and soup, and it was eaten without talk.", "Later the watch went by on its round, two men with one lantern.", "Later the mine head stood dark against the sky, as it had every night since the flood.",
  "Later Rowan lay awake for a while and listened to the town settle.", "Later a cart came in late from the Ore Road, and its driver had no news."];

/** The narration of a history scene: the walk there, the place, the hour, the event, the talk, the people seen, the
 * companions' word, what was paid and done, Rowan's count of what is due, an ending (≈ 3,500 characters). */
export function sceneNarration(scene, { people = [], r = rng(scene.n * 31), extraLines = [], dueLines = [] } = {}) {
  const place = PLACES.find((p) => p.key === scene.place);
  const party = scene.with.filter((k) => k === "corwin" || k === "edda");
  const time = r.pick(TIME[partOf(scene.hour)]);
  const talkers = scene.with.filter((k) => SAYS[k] && !party.includes(k));
  const talk = talkers.map((key, i) => {
    const p = IMPORTANT.find((q) => q.key === key);
    const lines = SAYS[key];
    const a = lines[(scene.n + i) % lines.length], b = lines[(scene.n + i + 1) % lines.length];
    const c3 = lines[(scene.n + i + 2) % lines.length];
    const lead = (line) => line.replace(/\.$/u, ",");
    return `"${lead(a)}" ${p.name} said. ${r.pick(REPLY)}\n\n"${b}" ${p.name.split(" ")[0]} went on after a moment. ${r.pick(REPLY)}${c3 !== a ? ` "${c3}"` : ""}`;
  });
  const companions = party.map((key) => `${r.pick(COMPANION[key])} "${SAYS[key][(scene.n) % SAYS[key].length]}" ${IMPORTANT.find((q) => q.key === key).name.split(" ")[0]} said, to nobody in particular.`);
  const parts = [`${r.pick(WALK)} ${place.look} ${time}`, scene.event, `${DETAIL[place.kind] ?? ""} ${ACTIVITY[place.kind] ?? ""}`.trim(), ...talk];
  if (people.length) parts.push(people.map((p) => `${p.name}, ${p.role}, was there as well; ${p.look}, ${publicLine(p)}.`).join(" "));
  parts.push(...companions, ...extraLines);
  parts.push(r.shuffle(NOTICE[scene.kinds[0]] ?? NOTICE.other).slice(0, 2).join(" "));
  return parts.filter(Boolean).join("\n\n");
}

const FOLLOW = { conversation: ["Before we go, I ask what else they can tell me, and who else I should talk to.", "I ask whether anyone else has been asking about this.", "I ask them to tell me again, slowly, from the beginning."],
  trade: ["I check what we got and ask what the same would cost in Saltmere.", "I ask who else has been buying lately."], quiet: ["We stay a while longer and just listen.", "We sit for a while before we go."],
  mystery: ["I look around once more for anything we missed.", "I ask who was here last, and when."], travel: ["We keep going and watch the road.", "We stop for a short rest and look back the way we came."],
  combat: ["When it is quiet, we see to the wounded and the dead."], humor: ["Once everyone has calmed down, I ask what started it."], exploration: ["I take a last look at the place before we leave."], other: ["We go on."] };
/** The scene's second exchange: the player's follow-up and the narration's continuation (the town's talk, what Rowan
 * noticed, the evening, Rowan's count of what is due, an ending). */
export function sceneFollowUp(scene, { r = rng(scene.n * 57), dueLines = [] } = {}) {
  const kind = scene.kinds[0];
  const player = r.pick(FOLLOW[kind] ?? FOLLOW.other);
  const talker = scene.with.find((k) => SAYS[k] && k !== "corwin" && k !== "edda") ?? scene.with.find((k) => SAYS[k]);
  const parts = [];
  if (talker) { const p = IMPORTANT.find((q) => q.key === talker); parts.push(`${p.name} thought about it before answering. "${SAYS[talker][(scene.n + 2) % SAYS[talker].length]}" ${r.pick(REPLY)}`); }
  parts.push(r.shuffle(TOWN_TALK).slice(0, 5).join(" "));
  // callbacks: what Rowan remembered of two earlier scenes (their first sentences, as they happened)
  const earlier = SCENES.filter((row) => row.n < scene.n);
  if (earlier.length) parts.push(`On the way back Rowan thought about the last days. ${r.shuffle(earlier).slice(0, 2).map((row) => `On day ${row.day}, ${row.event.split(/(?<=\.)\s/u)[0].replace(/^./u, (ch) => ch.toLowerCase())}`).join(" ")}`);
  for (const key of scene.with.filter((k) => k === "corwin" || k === "edda")) parts.push(`${r.pick(COMPANION[key])} "${SAYS[key][(scene.n + 1) % SAYS[key].length]}"`);
  parts.push(r.pick(WALK));
  parts.push(r.shuffle(NOTICE[kind] ?? NOTICE.other).slice(0, 2).join(" "));
  parts.push(r.shuffle(LATER).slice(0, 4).join(" "));
  if (dueLines.length) parts.push(`That night Rowan counted what was owed and when: ${dueLines.join("; ")}.`);
  parts.push(r.pick(CLOSE));
  return { player, narration: parts.join("\n\n") };
}

// ---- the canon (≈ 40k tokens by the Anthropic count) and the world sheet ---------------------------------------------------
const YEAR0 = 212; // the valley's reckoning: the present is the 212th year since the first adit
const EVENTS = [
  (r, p, f) => `the ${f.name} built ${p.name.replace(/^The /, "the ")}, and its first keeper was ${r.pick(FIRST)} ${r.pick(SURNAMES)}`,
  (r, p) => `a winter flood carried away the old bridge below ${p.name.replace(/^The /, "the ")}, and the town rebuilt it in stone within two summers`,
  (r) => `the Lampwrights struck for nine days over the price of lamp oil and won a farthing a flask`,
  (r, p, f) => `${f.name} quarrelled with the reeve over the tolls of the Ore Road, and the quarrel was settled by a feast instead of a fine`,
  (r) => `a fall in the north drift killed ${r.int(2, 7)} miners, and their lamps were the first hung in the lodge`,
  (r, p) => `a vein of rich grey ore was found near ${p.name.replace(/^The /, "the ")}, and the town grew by a street`,
  (r) => `the fever came up the river from Saltmere and the Hollow Chapel buried ${r.int(10, 40)} people that autumn`,
  (r, p, f) => `the reeve ${r.pick(FIRST)} ${r.pick(SURNAMES)} granted ${f.name} its charter, written on calfskin and kept in the Reeve's Hall`,
  (r) => `a dry summer lowered the river so far that the ore barges could not reach Saltmere until the rains`,
  (r) => `the first beam engine was hauled up the Ore Road in pieces on forty carts and set over the main shaft`,
  (r, p) => `bandits held ${p.name.replace(/^The /, "the ")} for a winter and were driven out by the carters and the watch together`,
  (r) => `the old adit was sealed with the reeve's iron after the water first broke into the lowest level`,
  (r) => `the Assay House set its seal on Greywater ore for the first time, and the Saltmere price rose by a fifth`,
  (r, p, f) => `${f.name} lent the town the money to rebuild after a fire on the miners' row`,
  (r) => `a great storm took the roof of the Hollow Chapel's tower, and the bell was rehung on oak from the gorge`,
];
const LAW = [
  (r) => `No miner shall be sent below without a lit lamp of his own and a second flask of oil; the shift's overseer answers for it with a fine of ${r.int(1, 5)} gold.`,
  (r) => `The lease of the Greywater mine is held by the reeve for the town; it may be sold only before the council and a notary of Saltmere, and only if the mine has not been worked for a span the council sets.`,
  (r) => `A sluice or gate between levels shall be opened only by the pump-master, and every opening shall be written in the pump ledger with the hour and the reading.`,
  (r) => `Ore found by a miner in his own time belongs a third to him and two thirds to the lease; the Tallymen count it at the mine head.`,
  (r) => `A debt to the Tallymen's Guild falls due on the day written; an unpaid debt is posted on the Tally Office door after noon of that day, and a tenth is added.`,
  (r) => `The Lampwrights may refuse to go below by a vote of the lodge; such a vote binds every member until the lodge votes again.`,
  (r) => `No assay shall be sealed that the assayer did not run with her own hands; a false seal is punished by the loss of the seal for life.`,
  (r) => `The watch may hold a man three days without the reeve's word, and no longer.`,
  (r) => `A bounty posted by the reeve's watch is paid at the Reeve's Hall, for the living unless the posting says otherwise.`,
  (r) => `The families of miners lost below keep their shares for a year and a day; a share sold within that year must be witnessed by the lodge master.`,
  (r) => `Carters on the Ore Road pay a toll of ${r.int(1, 3)} silver a cart at Saltmere crossing; a guard riding with the cart pays half.`,
  (r) => `The Hollow Chapel holds a vigil for the missing; after the vigil the missing are counted dead for the purposes of shares and debts.`,
  (r) => `Blasting powder shall be kept in the stone house at the mine head and carried below only by a sworn shot-firer.`,
  (r) => `Any person may enter the old workings with the reeve's leave; the seals of the old adit shall be broken only by the reeve's own hand.`,
  (r) => `Wages are paid in silver at the Tally Office every seventh day; a miner hurt below is paid half wages until he is whole.`,
];
const CUSTOMS = [
  (r) => `A lamp is left burning in the window of every house that has someone below, and put out only when they come up.`,
  (r) => `Miners do not whistle underground; a whistle below is said to call the water.`,
  (r) => `A stranger at the Lamp and Pick is given the first drink free and asked his mother's name.`,
  (r) => `On the first day of each month the Lampwrights tap every prop in the upper drift and listen for the dead note of rot.`,
  (r) => `The bread taken below is black and salted, and a crust is left at the face for the Deep Saint.`,
  (r) => `A promise made at the lodge door is binding as a debt, and the lodge remembers it.`,
  (r) => `Carters name their mules after reeves, past and present, and nobody takes offence.`,
  (r) => `Children are not allowed in the bell tower; a bell rung without cause is said to call the dead.`,
  (r) => `At the harvest supper each farm sets a place for every member of the family, living or below.`,
  (r) => `A miner's lucky stone is never sold; a stone that comes back to a family means its owner gave it away living.`,
];
const MONTHS = ["Thaw", "Seed", "Lamb", "Green", "Hay", "High", "Ore", "Harvest", "Smoke", "Frost", "Dark", "Hearth"];
const FEASTS = [["the Lighting", "every lamp in the town is lit at once at dusk, for the miners below"], ["the Saint's Bread", "the chapel bakes for every family and the reeve pays"], ["the Weighing", "the year's ore is weighed before the council and the price for Saltmere is set"],
  ["the harvest supper", "the hill farms feast and set places for the absent"], ["the Lodge Night", "the Lampwrights hang the lamps of the year's dead"], ["the Carters' Race", "the carters race empty wagons down the Ore Road to the third waymark"]];

/** The canon documents, generated until their mass by the Anthropic count reaches `targetTokens` (3.08 characters a
 * token for English prose, the ratio MERGE_ROUND_3's count gave). */
export function canonDocuments(targetTokens = 40_000, others = otherPeople()) {
  const r = rng(99);
  const factions = FACTIONS;
  const places = PLACES;
  const docs = [];
  // 1. the valley, place by place
  docs.push({ title: "The Greywater valley — canon", body: places.map((p) => {
    const f = r.pick(factions);
    const who = r.pick(others);
    return `## ${p.name}\n${p.look} It was ${r.pick(["built", "first used", "named", "settled"])} in the ${r.int(20, 190)}th year of the valley's reckoning, and ${f.name} has had a hand in it since. ${who.name}, ${who.role}, is often seen there. ${r.pick(["Locals say the place is older than the town.", "The place is busiest on wage days.", "In winter the place is half empty.", "Strangers rarely find it without asking.", "The place has changed hands three times in living memory."])} ${r.pick(["Its stones came from the mine's own spoil.", "Its timbers came from the gorge woods.", "Its doors are painted the town's grey.", "Its well is the sweetest in the valley."])}`;
  }).join("\n\n") });
  // 2. the guilds and the families
  const families = [...new Set(others.map((p) => p.name.split(" ").slice(1).join(" ")))];
  docs.push({ title: "The houses and guilds of Greywater", body: [
    ...factions.map((f) => `## ${f.name}\n${f.note} Its charter dates from the ${r.int(30, 180)}th year. It meets ${r.pick(["on the first day of each month", "every seventh day", "at the full moon", "whenever its master calls"])} and keeps its records ${r.pick(["in the Reeve's Hall", "in its own strongbox", "at the Tally Office", "in the chapel's crypt"])}. Its colour is ${r.pick(["grey", "lamp-yellow", "iron-black", "river-brown", "slate-blue", "copper"])}.`),
    ...families.map((name) => `## The ${name} family\nThe ${name}s are ${r.pick(["miners", "carters", "farmers", "shopkeepers", "clerks", "smiths"])} by trade and have lived ${r.pick(["on the miners' row", "below the chapel", "by the carters' yard", "across the gorge", "on Wayside square"])} for ${r.int(2, 8)} generations. ${r.pick(["They are known for their tempers.", "They are known for their honesty.", "They keep to themselves.", "They marry into the Lampwrights.", "They hold a share in the mine.", "They owe the Tallymen's Guild money."])} ${r.pick(["An ancestor", "A great-grandmother", "A founder", "An uncle of the family"])} ${r.pick(["died in the old fall", "won the Carters' Race three times", "sat on the reeve's council", "struck the first grey vein", "built the Widow's Bridge rail"])}.`),
  ].join("\n\n") });
  // 3. the law
  const clauses = [];
  for (let i = 0; i < 40; i++) clauses.push(`${i + 1}. ${LAW[i % LAW.length](r)}${i >= LAW.length ? ` (As amended in the ${r.int(100, 210)}th year: ${r.pick(["the fine is doubled for a second offence", "the reeve may grant an exception in writing", "the lodge master must be told", "the chapel must be told"])}.)` : ""}`);
  docs.push({ title: "The mining law of Greywater", body: `The law of the mine, as the council keeps it.\n\n${clauses.join("\n")}` });
  // 4. the customs and the calendar
  docs.push({ title: "Customs, feasts and the calendar", body: [
    `The valley counts twelve months of thirty days: ${MONTHS.map((m) => `${m}-month`).join(", ")}. The present is the ${YEAR0}th year since the first adit was cut.`,
    ...FEASTS.map(([name, what]) => `## ${name[0].toUpperCase()}${name.slice(1)}\nAt ${name}, ${what}. It falls in ${r.pick(MONTHS)}-month.`),
    ...CUSTOMS.map((custom) => `- ${custom(r)}`),
  ].join("\n\n") });
  // 5. the deep (consistent with the secrets: the levels, the sluice, the chute)
  docs.push({ title: "The deep: levels, water and the old workings", body: [
    "The Greywater mine has three levels under the main adit. The Upper Drift runs east from the adit to a bend, then north to a timbered gallery where the old ore chute drops to the level below. The Lower Workings lie under the winze, wide galleries of the richest grey ore. The Drowned Level lies under those: the oldest workings, flooded since the water first broke in, holding the old miners' chapel and the lower gate of the sluice.",
    "The old adit, west of the town, was the first way into the hill; it was sealed with the reeve's iron when the water first broke into the lowest level. Beside it stands the sluice that lets water out of the old workings into the gorge stream — or, opened the wrong way, into the levels.",
    "The pump-master keeps the beam engine over the main shaft and writes every reading and every opening of a gate in the pump ledger. Without the engine, water in the lower levels rises; the miners reckon it at about a fathom a day when the sluice is wrong.",
    "Miners say the Deep Saint watches the levels, and that the chapel bell rings by itself before a disaster. The chapel's records show it has rung by itself twice in two centuries, both times before a fall.",
  ].join("\n\n") });
  // 6. the chronicle, year by year, until the mass is reached
  const tokens = () => docs.reduce((sum, d) => sum + Math.round(d.body.length / 3.08) + 8, 0);
  const chronicle = [];
  const BOOKS = ["the chapel's record", "the Reeve's Hall's record", "the lodge's record", "the carters' tally", "the Assay House's daybook"];
  for (let i = 0; tokens() + Math.round(chronicle.join("\n").length / 3.08) < targetTokens && i < 3000; i++) {
    const event = r.pick(EVENTS);
    chronicle.push(`- Year ${(i % YEAR0) + 1} (${BOOKS[Math.floor(i / YEAR0) % BOOKS.length]}): ${event(r, r.pick(places), r.pick(factions))}${r.next() < 0.4 ? `; ${r.pick(EVENTS)(r, r.pick(places), r.pick(factions))}` : ""}.`);
  }
  docs.push({ title: "The Greywater chronicle", body: `What the chapel and the Reeve's Hall recorded, year by year (the chapel's copy; the years are not in order).\n\n${chronicle.join("\n")}` });
  return docs;
}

/** The world sheet (the DM guide), ≈ 6k tokens by the Anthropic count. */
export function worldSheet() {
  const r = rng(5);
  const prices = [["a loaf of black bread", "2 cp"], ["a night at the Lamp and Pick", "1 sp"], ["a week's room at the Lamp and Pick", "7 sp"], ["a flask of lamp oil", "1 sp"], ["fifty feet of hempen rope", "1 gp"], ["a miner's lamp", "5 sp"], ["a pick", "2 gp"],
    ["a longsword's new edge", "5 gp"], ["a mail shirt's repair", "13 gp"], ["a mule", "8 gp"], ["a cart to Saltmere", "6 gp"], ["the river toll", "1 sp a head"], ["willowbark, a bundle", "1 gp"], ["a healer's visit", "5 sp"], ["a pint of ale", "4 cp"], ["a hot pie", "3 cp"]];
  const travel = [["Greywater", "the mine head", "10 minutes"], ["Greywater", "the old adit", "30 minutes"], ["Greywater", "the Widow's Bridge", "40 minutes"], ["the Widow's Bridge", "Hollin farm", "1 hour"], ["Greywater", "Saltmere crossing", "a day on foot, 6 hours by cart"], ["Saltmere crossing", "Saltmere", "2 hours"], ["the mine head", "the Upper Drift's bend", "20 minutes"]];
  return [
    "# The world sheet: Greywater",
    "Greywater is a mining town in a steep river valley. Its mine has gone quiet: the lower workings flooded, three miners are missing, scavengers strip the dark, and the town's lease may be sold. Play is grounded: costs are real, people remember, the clock matters.",
    "## Tone\nPlain, concrete, warm toward ordinary people; danger is real but not cruel. The town is tired and proud. Humour comes from people, not from winks at the player.",
    "## Rules\nDungeons & Dragons fifth edition. The party is level 3. Checks use the usual difficulty classes (easy 10, medium 15, hard 20). The server rolls every die and keeps the receipts; the DM never invents a roll.",
    "## Money\nGold pieces (gp), silver pieces (sp) and copper pieces (cp): 1 gp = 10 sp = 100 cp. Prices in Greywater:\n" + prices.map(([what, cost]) => `- ${what}: ${cost}`).join("\n"),
    "## Travel\n" + travel.map(([a, b, t]) => `- ${a} to ${b}: ${t}`).join("\n"),
    "## Time\nThe day turns at first light. Shops open at the morning bell (7:00) and close at the evening bell (19:00). Dusk is about 19:00 at this season. The Tally Office counts noon by the chapel bell.",
    "## The people of the town\n" + IMPORTANT.filter((p) => !["hesk", "fenn", "garrow"].includes(p.key)).map((p) => `- ${p.name}: ${p.description}`).join("\n"),
    "## The places\n" + PLACES.map((p) => `- ${p.name}: ${p.look}`).join("\n"),
    "## Weather in this season\n" + Array.from({ length: 6 }, () => `- ${r.pick(["Rain from the west", "Clear and cold", "Fog in the valley", "Wind down the gorge", "Grey and still", "Showers by afternoon"])}: ${r.pick(["the Ore Road turns to mud", "sound carries far", "the river rises", "the slag heaps steam", "the carters stay in the yard", "the mine head is slick"])}.`).join("\n"),
  ].join("\n\n");
}
