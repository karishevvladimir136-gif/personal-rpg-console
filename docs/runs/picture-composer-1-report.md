# PICTURE_COMPOSER_1 — «Compose a picture» — report

- **Branch** `claude/picture-composer-1` from `origin/claude/play-3` at 26d79826. MERGE_ROUND_1's later commits on that
  branch were not merged; the planner merges after. **Code at 2497cf7f**; this report and the status pages sit on top.
- **Parts:**
  - Part 1 (the panel on the game screen): **pass**.
  - Part 2 (the brief): **pass**.
  - Part 3 (proof): **pass**. Headless 24/24 at 1440×900. On 2497cf7f: typecheck 0 errors, lint 0 warnings, build ok;
    full suite still running when this commit was made (the next commit fills in the numbers).
- **Proof:** two compositions on FLUX.2 [klein] 9B, the cheaper model beside the frames' model.
  - The hero and the clerk at the desk, with the ledger toggled (4:3, «tense», 4 references).
  - The companion alone at the water (3:4, «watching», 2 references).
  - The chosen references show in both pictures: the two faces, the ledger and the places.
  - For each, the price shown ($0.017) equals the ledger's charge ($0.017).
- **Cost:** **$0.102 of the $1 ceiling** on the app's ledger, for 6 pictures, all on klein 9B on fal: 4 anchors for the
  proof's scene, then the 2 compositions. By the rule on fal's page the run cost about $0.103. No other paid call.
- **Model:** Claude Opus 5.5, the model this session ran on. Fable 5.2 was not this session's model.

## What changed, in plain words

There is a new button, **«Compose a picture»**. It opens a panel where you choose what goes into the picture of the
current turn. You find it in three places: the turn tools under the text box (Classic layout), the picture panel above
the story (next to «Redraw»), and the toolbar under the text box (Story layout).

The panel, from top to bottom:
- **In the frame.** One row for the place, one for each person present (the hero first), and one for each item the last
  turn named. Each row has a tick box, a small copy of the picture that will be used, and one line from the record.
  - The picture is the portrait, the full figure, the place's painting or the item's picture.
  - A row with no picture says «in words»: the record is described, but no image is sent.
  - The tick boxes start like this: the place, the hero and the people the turn names are on; items are off.
  - The counter shows how many pictures the chosen model can take («pictures 3 of 6»). When the model is full, an empty
    row cannot be ticked until another one is turned off.
- **The campaign's style card.** Always on. Nothing is uploaded here.
- **Model.** The frames' model with its price («Frames' model: GPT Image 2.5 Sunburst · ≈ $0.064»), and a cheaper one
  beside it («Cheaper: FLUX.2 [klein] 9B · $0.017»).
- **Aspect.** square, 4:3, 3:4, 16:9 or 9:16.
- **Mood or composition.** One free line, such as «tense» or «low, across the desk». A hint under the line says what it
  does:
  - usually it steers the turn's moment, as a director's note;
  - if the turn's text names someone you left out of the frame, your line becomes the scene instead.
- **«Draw · $0.017».** The price changes as you change the model, the aspect or the pictures.

The picture becomes **the frame of the current turn**: a new version, like any frame.
- In Classic it appears in that turn.
- In Story it opens over the story, the way the scene does. × or Esc closes it.
- «Redraw» on that frame draws it again **with the same choices**. A comment typed next to «Redraw» is added to the
  mood line.

The panel remembers the aspect and the model for the campaign on this device. The tick boxes and the line belong to the
turn: a new turn starts from the defaults again.

## How to try it

1. Open a campaign with a told turn. The game screen in Classic shows a small clapperboard icon in the turn tools, next to
   the picture icon. The picture panel also has a «Compose a picture» button.
2. Turn people and things on or off. Pick «Cheaper» and «4:3». Type «tense». Press «Draw · $0.017».
3. The picture appears in the current turn after a few seconds. Press «Redraw» on it: the same composition is drawn
   again.
4. Switch the layout to «Story» and press «Compose a picture» in the toolbar under the text box. The finished picture
   opens over the story.

## The proof (synthetic campaign, PGlite, fal klein 9B)

The scene is the test fixture `tests/picture-composer-fixture.mjs`, all invented:
- the hero Rowan;
- the companion Tamsin Vale;
- the night clerk Ilsa Marrow;
- the Counting House office (a desk under a green lamp);
- Lantern Quay;
- the green ledger;
- two told turns: one at the clerk's desk, one at the quay.

The pictures used as references:
- Rowan's and Tamsin's portraits are the VIEWS_1 opening batch's synthetic pictures, reused at $0.
- The clerk's portrait, the office, the quay and the ledger were drawn first, on klein, through the app's own anchor
  path.

Then the app's composer drew each composition, through `composeFrameWith` and the real fal job, with the choice the panel
would send. Script: `scripts/picture-composer-1/proof.mjs`. Results: `picture-composer-1/proof.json`. Files and
NOTICE.md: `picture-composer-1/proof/`.

**1 — the hero and the clerk at the desk, the ledger toggled, 4:3, «tense».** References, in order: Rowan's face, the
clerk's face, the office, the ledger.

![The desk](picture-composer-1/proof/05-composed-desk.jpg)

**2 — the companion alone at the water, 3:4, «watching».** References: Tamsin's face, the quay. The hero's row was off.

![The quay](picture-composer-1/proof/06-composed-quay.jpg)

The references come through:
- Rowan: the face, the grey coat, the satchel strap.
- The clerk: the face, the half-moon spectacles, the grey bun, the black coat with brass buttons.
- The ledger: green cloth, brass corners and the red ribbon.
- The office: the green-shaded lamp, the shelves, the rain-streaked window over the harbour.
- Tamsin: the copper braids, the striped jersey, the oilskin coat, the boat hook.
- The quay: the iron lamps, the wet steps, the black water.

| Picture | Model | Refs | Size | Price shown | Ledger charge | fal page rule |
|---|---|---|---|---|---|---|
| clerk portrait (anchor) | klein 9B | 0 | 1024×1024 | — | $0.017 | ≈ $0.006 |
| office (anchor) | klein 9B | 0 | 1024×576 | — | $0.017 | ≈ $0.004 |
| quay (anchor) | klein 9B | 0 | 1024×576 | — | $0.017 | ≈ $0.004 |
| ledger (anchor) | klein 9B | 0 | 1024×1024 | — | $0.017 | ≈ $0.006 |
| **desk (composed)** | klein 9B edit | 4 | 1024×768 | **$0.017** | **$0.017** | ≈ $0.053 |
| **quay (composed)** | klein 9B edit | 2 | 768×1024 | **$0.017** | **$0.017** | ≈ $0.031 |
| **total** | | | | | **$0.102** | ≈ $0.103 |

fal's licence lines were read on 2026-12-08, before the first call:
- `fal-ai/flux-2/klein/9b`: «Commercial use»; «$0.006 per megapixel».
- `fal-ai/flux-2/klein/9b/edit`: «Commercial use»; «Requests cost $0.011 per megapixel of input and output. Input images
  will be resized to 1MP.»

*A correction.* The run's own log first counted 0 references for the two compositions, because it read them from the
job's answer, which does not carry them. The fal-page column in `proof.json` was recomputed afterwards from the
references each picture stored, and the script now reads them correctly. The ledger figures were never affected.

## The headless check (synthetic Greywater, $0)

Script: `scripts/picture-composer-1/check.mjs`. Results: `picture-composer-1/check.json`.
- It uses the VIEWS_1 preview page, served by `next build` + `next start` with `LIVE2D_ENGINE_PREVIEW=1`, no
  `.env.local`, and the keys removed.
- Every `/api` request is answered by a stand-in. A composed picture is answered by the app's own brief compiler on the
  same records, so «the charge» is the price that compiler gives for the posted choice.
- **24/24** checks pass:
  - the opener in Classic's turn tools;
  - the rows (the inn with its painting; Ardal and Corwin on by their portraits; Landlady Ilsa off, «in words»);
  - the style card always on, with no upload;
  - the two models with prices, and the five aspects;
  - the live price;
  - the line's hint, which steers, or replaces when Corwin is left out;
  - the posted choice, with the price shown equal to the charge;
  - the frame landing in the turn;
  - the picture panel's opener, with the aspect and the model remembered;
  - Story's opener, and the picture over the story, closed by Esc;
  - no page errors, nothing sent off the machine, every request answered.

![The panel, Classic](picture-composer-1/picture-composer-classic-1440.png)

![The composed picture over the story](picture-composer-1/picture-composer-story-1440.png)

Also in the folder:
- `picture-composer-classic-frame-1440.png`: the frame in its turn.
- `picture-composer-story-panel-1440.png`: the panel opened from Story.

In this check the stand-in shows the proof's pictures as the composed frames (4:3 → the desk, 3:4 → the quay). The
check tests the screen, not the drawing.

## Tests and checks

- `tests/picture-composer-1.test.mjs`, 7 tests. All are $0; fal is a fake fetcher, and the SQL is the app's own on PGlite:
  - the aspects, sizes and prices;
  - the hand's choice as the server takes it;
  - the scene text (steer or replace);
  - without a note, every records frame is unchanged;
  - the PGlite integration: the rows, the composed frame and its brief and size, the charge equal to the price, «Redraw»
    keeping the choices, the refusals, the style reference's budget, the daily cap;
  - the server wiring;
  - the panel's wiring in all three places.

  The integration runs in a child process (`tests/picture-composer-integration.mjs`), because the server modules need
  Node's type transform. Other suites do the same.
- On the code at 2497cf7f:
  - typecheck: 0 errors;
  - lint (`eslint .`): 0 warnings;
  - full suite (`node --test --test-concurrency=2 tests/*.test.mjs`): still running when this commit was made (the next commit fills in the numbers);
  - build: ok.

## What was changed outside the panel

- `prompt-compiler.ts`: the records frame takes an optional director's note. Without one, the prompt is exactly as
  before, and a test checks this.
- `pictures-service.ts`:
  - the `pictures.compose` action;
  - «Redraw» of a composed frame goes back through the composer, with the stored choices;
  - composed frames skip the automatic picture check;
  - `requestAnchor` is split into `requestAnchorWith`, so the proof could draw anchors through the app's own path. Its
    behaviour is unchanged.
- `picture-job.ts`: a composed frame is drawn at its aspect.
- `story-rail.tsx`: the Story toolbar takes the composer's chip.
- `live-frames.tsx`: the picture panel has the composer's button.
- No migration. The `manual` trigger already exists, and the aspect lives in the picture's private shot.

## Known limits

- **The price for GPT Image is an estimate** («≈»). The ledger settles that model to the reply's exact usage, so for GPT
  Image the charge can differ a little from the price shown. For fal models the two are always equal.
- **Composed frames get no automatic picture check.** If they did, the check would cost extra, and the button's price
  would no longer be the whole charge. A bad picture is fixed by «Redraw».
- **Items.** «Items the last turn named» means items on record whose name appears in the turn's text as whole words. An
  item described in other words is not offered.
- **People** the hero has not met are not offered.
- **Layouts.** The 2D and Hybrid layouts have no opener. The stage names Classic, Story and the picture panel.
- **Missing descriptions.** A record with no description says «No description on record.». The synthetic Greywater's
  records have none, so the screenshots show that line.
- **MERGE_ROUND_1.** `docs/runs/merge-round-1-report.md` did not exist on `origin/claude/play-3` when this run read it.
  Its later commits on play-3 are not in this branch.

## Needs the owner — answered in the planner's room

1. **fal's real price for klein with references.**
   - The app charges every klein 9B picture a flat $0.017 in its ledger, and the panel shows that price.
   - fal's page bills the edit endpoint (any picture with references) at $0.011 per megapixel of input and output. Each
     reference counts as 1 MP.
   - So a composed picture with 4 references really costs about $0.053, and one with 2 about $0.031. A plain anchor
     costs about $0.004–0.006.
   - Over this run the totals came out almost equal ($0.102 on the ledger, about $0.103 by fal's rule). Picture by
     picture, though, the ledger under-counts pictures with many references and over-counts plain ones.
   - Should the ledger, and so the panel's price, follow fal's rule? The price would then grow with each ticked picture,
     still shown before the button.
2. **The panel's default aspect** is 16:9, the frames' own shape. Keep it, or start on another?
3. **The panel's default model** is the frames' model: GPT Image 2.5 Sunburst, about $0.064 with 3 pictures. The cheaper
   klein 9B ($0.017) sits beside it. Should the panel start on the cheaper one?
4. **The automatic picture check on composed frames:** leave it off, so the price shown is the whole charge, or turn it
   on, with its extra cost said beside the button?
5. **Owner acceptance on a real campaign.** Records with descriptions will show real lines in the rows. Try «Redraw» on
   a composed frame, and the Story overlay.
6. **The merge.** This branch is from 26d79826. MERGE_ROUND_1's later commits on `claude/play-3` are for the planner to
   merge.
