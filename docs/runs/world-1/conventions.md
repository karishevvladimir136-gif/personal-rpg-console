# WORLD_1 Part 1 — how published fantasy world and region maps are drawn

Fifteen published maps were looked at on 2026-12-08 (downloaded to the session's scratchpad, viewed, deleted — none is
kept, none is in the repository, nothing was traced or copied). What follows is what they have in common, in our own
words, and what the engine and the painter take from it.

## The maps looked at

| # | Map | By / publisher | Where it was seen |
|---|---|---|---|
| 1 | The Sword Coast and the North (the 2015 high-resolution map), whole and one detail | Mike Schley, Wizards of the Coast | D&D Beyond «Map of Faerûn» resource page (media.wizards.com) |
| 2 | The Inner Sea region (2019) | Paizo | PathfinderWiki, «Inner Sea region» |
| 3 | Inner Sea Poster Map Folio (the cover's map, 2011) | Rob Lazzaretti, Paizo | PathfinderWiki, «Inner Sea Poster Map Folio» |
| 4 | Golarion, the world («Not to Scale») | Paizo | PathfinderWiki, «Golarion» |
| 5 | Tal'Dorei (2018) | Deven Rue | Nerdist, «Artist Deven Rue Puts Critical Role on the Map» |
| 6 | The City of Whitestone (2022) | Andy Law, Darrington Press | Darrington Press, «Mapping the City of Whitestone» |
| 7 | Dolmenwood, the players' map | Necrotic Gnome | Necrotic Gnome, «About Dolmenwood» (the book's spread) |
| 8 | Narnia and the surrounding countries (1972 poster) | Pauline Baynes | Wikipedia, «Narnia (world)» (small) |
| 9 | The Hyborian Age (1950 edition's map) | Gnome Press | Wikipedia, «Hyborian Age» (small) |
| 10–15 | Six of the author's own maps: the world as a diagram, Wilderland, a draft of the Shire, a working map of the south on squared paper, a pencil Mordor, a working map of the north-west on squared paper | J.R.R. Tolkien | The Tolkien Estate, «Maps» |

Two scales are in the set on purpose: world/continent (1–5, 8–10, 13–15), region (7, 11, 12) and one city (6).

## What every one of them does

**Land and water**
1. **The coast is drawn first and darkest.** One crisp dark line; the sea is one flat field behind it. A paler band
   hugs every shore (1, 4, 5: a halo a few millimetres wide) — the shelf — so land reads against water at any size.
2. **Mountains come in chains, never alone.** A chain is the map's spine (11: one range top to bottom; 5: a spine
   down the peninsula). They are drawn as side-on peaks in a row (5, 9, 11, 14) or as shaded relief (1, 2); either
   way a run of them, with foothills fading out at the sides.
3. **Rivers start in the mountains and end in the sea or a lake.** Thin, single, they join and never split (1, 5, 7,
   12); they widen towards the mouth. A lake sits in a basin between ranges (2: the great lake; 7: the lake in the
   middle of the wood).
4. **Forests are masses with a scalloped edge**, darker than the plain, filled with a tree texture (1, 2, 7, 11).
   Deserts sit behind a range (1, 2), marsh at river mouths and low coasts, ice at the top edge.
5. **North is up**, always; a compass rose says so even where nobody would doubt it.

**Realms**
6. **A realm is a piece of land bounded by those things**: its border follows a river, a ridge or the coast (2: thin
   dark-red lines along ridges and rivers; 9: plain lines). Where there is no border line (1, 5, 8) the realm is named
   by lettering spread across it, and that is enough.
7. **Each realm reads as one colour of ground** only faintly — the terrain stays visible under any tint (2).
8. **Capitals stand on rivers, river mouths and coasts**; hardly any city stands in open land away from water.
9. **Roads run between cities** as a thin line of another colour than the rivers — red or tan against blue (1: the
   named trade road in red hatching; 5: orange lines; 12: red road, blue water). Few: the great roads only.

**Marks and lettering — by rank**
10. **A settlement is a dot and a name**; a capital gets a bigger mark (a ringed dot, a star, a banner — 5 puts the
    great cities' names on red scrolls). At region scale the dot becomes a little picture of the place (7).
11. **Lettering sizes by rank: sea and realm > range and forest > capital > town.** Realm and sea names are large,
    wide-spaced, often capitals, and may curve along the thing they name; natural features are italic; settlements
    are small and upright, to the right of or under their dot. Colour says the kind: blue for water, red for roads,
    black for land (1, 11, 12).
12. **Every label sits on a light ground** — a halo or a pale patch — so it reads over any terrain (1's detail).

**The sheet**
13. **A neat line frames the map; parchment shows outside it** (1, 4, 5, 6). The compass rose stands in empty sea, in
    a corner; the scale bar under it; the title in a cartouche in another corner (6, 7, 11). Ships and sea-beasts
    live only where the sea is empty (5, 8).
14. **The edge names what lies beyond**: an arrow «to …» in the sea (1), «Western Lands ←» at the margin (11), «To
    the … Sierras» along a city map's frame (6). A map never just stops.
15. **The unknown is drawn fainter and says so**: a continent with a question mark after its name (4), empty paper
    past «the edge of the wild» (11).
16. **The city map names its wards along the streets and numbers its places** with a legend (6); the roads leaving
    town are named at the frame.
17. **The author's grid is under the drawing**: the working maps (13, 15) are on squared paper with a scale per
    square — the geography is decided on a grid, the art comes after.

**What none of them does:** no sheet in the set carries a locator inset (the party's region as a small box on the
world, the world as a small inset on the region). Books solve it with the world map on the endpaper and the edge
arrows of 14. The inset is an atlas convention; we keep it because the screen has no endpaper — it is ours to add,
not something the set shows.

## The pointer: `usaciv` (Andrej Karpathy, 2026-11) — the structure, not the code

Read: the live page's markup, the first lines of its entry module (what it loads and in what order) and its two
manifest files (lenses and sources). No licence was seen; **nothing was taken** — no code, no data, no art.

The shape it has, which is ours to take:
- **One grid.** One world file of cells is the ground truth; everything else is a view of it.
- **Many lenses.** Nineteen lenses in seven groups, each a small record — an id, a group, a unit, a colour ramp, a
  scale and one value per place — drawn over the same grid; a legend per lens. A lens never redraws the land.
- **A city view per settlement**, opened from the map; a minimap in the corner that jumps on click.
- **Every number names its source**: a manifest of thirty-one sources with publisher, vintage, licence and what each
  is used for; an «Almanac» in the app says what each figure means.
- **A coverage check**: the author's own note that the build skipped a few states — the lesson is to count what the
  grid covers before calling it done.

What we take: the world sheet is one grid (`96 × 54` cells); terrain, realms, roads, faiths, danger and «what is
known» are lenses over it (a value per cell or per place, each with a legend); a town view per settlement (the
existing town scale); the inset as the minimap; every place and realm on the sheet says where it came from (`pack` —
the owner's sources — or `invented`); a coverage check runs before the sheet is saved (every land cell is in a realm
or marked wild, every realm has a capital, every capital has a road or a note that it has none).

## What the engine draws from this (Part 3)

| Convention | In the world chain |
|---|---|
| 1 coast first, shelf band | pass `world-land`: the sea field, a paler shelf band from the distance-to-coast field, the coast line darkest |
| 2 chains | mountains drawn as rows of peaks along the grid's mountain cells; hills as foothills beside them |
| 3 rivers | the sheet's river paths, thin, widening to the mouth, in the water colour; lakes as water |
| 4 forests, desert, marsh | a texture per kind of ground (forest dotted and darker than the plain, marsh dashed, desert sand); the edge follows the grid's cells, softened — not a drawn scallop |
| 6–7 realms | pass `world-realms`: a faint tint per realm, a border line where two realms meet |
| 8–9 capitals, roads | roads between capitals in the road colour (not the water colour), under the marks |
| 10–12 marks, lettering | pass `world-marks`: marks by rank (capital ringed, town a dot); names as text by rank — a realm's name in wide-spaced capitals across its land, rivers italic, a capital's name larger than a town's — each with a dark halo so it reads over any ground; seas are not named |
| 13 the sheet | **not drawn**: the engine's world fills its pane — no frame line, compass rose or cartouche; the world's name is on the Map page's crumb |
| 14 beyond the edge | at town scale only (as before this stage): a way out is a mark at the edge named «→ place»; the world and region levels do not name what lies beyond |
| 15 the unknown | fog over what nobody knows; rumoured places fainter, their names with a question mark |
| 17 the grid | the sheet's grid is the record; the painting is laid over it and never moves it |
| the inset (ours) | the world in the corner of the region, the region in the corner of the town; the party's region a box on the world |

## What the painter is told (Part 4)

The prompt as sent is `docs/runs/world-1/paint/prompt.txt` (built by `src/lib/world/paint.ts`). In it, from the list
above: a map seen from straight above, north up (5); the coast first and darkest, exactly where the sketch has it, with
the pale shelf along it and the sea one calm field (1); mountains as chains of side-on peaks lit from the west with
foothills at their sides, along the sketch's ranges (2); rivers thin, from the mountains to the sea or a lake, widening
to the mouth (3); forests as dark scalloped masses with a tree texture (4); each realm's ground faintly its own tint (7);
every town a small cluster of roofs and every capital a small walled city at the exact spot of its mark (10); roads as
thin red-brown lines between them (9); **no lettering at all** (the engine writes the names); nothing moved, added or
removed. The sheet's furniture (13) is refused on purpose — no frame, no compass rose, no ships or sea-beasts — because
the picture must lie exactly over the grid.
