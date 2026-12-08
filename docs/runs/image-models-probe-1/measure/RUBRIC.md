# The measure, by eye — the rubric each sheet is read with

3C's coordinate ruler (`src/lib/live2d-gl/sketch-ruler.ts`), read by eye on blind crop sheets instead of by a paid vision
call. Each sheet is one picture under a code (`<place>-<3 digits>`); the reader does not know the model. The code → picture
map is `codes.json`, opened only after every sheet is read.

A sheet: top left, the picture with the sketch's points (red rings, numbered); top right, the sketch with the same points.
Below, per thing: its name, the sketch's crop (small), and the picture's crop (15 % of the picture's width, square, centred
on the sketch's point; red crosshair = the point; a 10 × 10 grid, cell k spans k/10 … (k+1)/10, labelled 0–9 at the top and
left edges). Grey/dark fill at a crop edge is outside the picture.

For each thing, answer from the picture's crop (the full picture above only helps to tell what a thing is):
- **yes**: that thing is drawn at the point or touching it (the crop shows it at or near its centre), however it is drawn.
  Judge the kind of thing and where it is, not its detail or number: one rock for «boulders», a few posts for «stakes», a
  plain mark for a place, a thing partly covered by another thing all count as yes. Give **cx, cy**: the centre of that
  thing within the crop, as fractions of the crop from its top-left (0..1), to the nearest 0.05 (a grid line is a multiple
  of 0.1; a cell's middle is k/10 + 0.05). If the thing runs past the crop's edge, the centre of the part that is inside.
- **no**: nothing at the point could be that thing (empty ground, sky, wall, water, only background), or the thing is
  painted elsewhere in the picture and not in the crop.
- **other**: only when a player pointing at the point would name a different kind of thing (a cart where a well should
  be, a house where a bridge should be).
- **saw**: a few words.

Loose classes: «stone» is any rock, boulder, heap or mound of stone; «wall» any wall, fence or shed side; «post» any pole,
stake or signpost. A marker stone on a patch of path, or a path or opening, is a way in or out wherever it stands. On the
town map a place may be a small landmark (a roof, a tower, a bridge) or a map glyph standing for it.

Displacement (3C's `rulerRows`): for a yes, hypot(Δx / W, Δy / H) × 100 from the point to the centre given, rounded to
0.1 — one grid cell is 1.5 % across and 2.67 % down on a 16:9 picture; «no» and «other» count 100. Median: the sorted
values' element at ⌊n/2⌋, as 3C's `rulerSummary`.
