# TOWN_SEED_1 Part 3: the paintings over the plan

**What these are.** Paintings of four synthetic settlements made for this stage's check (and, in Part 4, the
synthetic proof campaign's town): Hobb's Green (village), Kettleby (market town), Ironmouth Basin (river port) and
Cindersby (industrial town). The fixtures are in
`src/lib/ui/preview/town-seed-1-towns.ts`. No owner data, no real campaign and no real place went into any of them.

**Painter.** fal `fal-ai/z-image/turbo/image-to-image` (Z-Image Turbo, Tongyi-MAI's 6B model). Licence line from its fal
page, read 2026-12-08 before the first call: «License | Commercial use enabled» (page table; licenseType "commercial").
fal's listed price is $0.005 a megapixel.

**What went in.**
- The structure image is the plan's own render: `town-plan-raster.ts` in the map style at 16 px a tile, 1280 × 768.
  It is saved here as `<town>-plan.jpg`.
- The prompt is the app's own (`planPaintPrompt` in `src/lib/live2d/engine/town-plan-paint.ts`). It names the theme
  and the town's places by kind and where they sit, and never a place's name or its own things.
- Each call used 8 steps, PNG output, the safety checker on, and a fixed seed per town and strength.
- No reference image was sent and no style or likeness of anyone was asked for. Nothing came from any third-party
  engine or map.

**Calls.** 14 paintings at $0.01 each, $0.14 in all. That counts 1 MP in and 1 MP out, which is high. Every call is
recorded with its fal request id in `../../town-seed-1-ledger.json`. Ceiling $3, Part 3 guard $2.

**Verdicts.** Every painting was checked against its plan with `scripts/town-seed-1/drift.mjs`. Each lot was looked
for in the painting; a stop moved more than two ruler squares is a fail. Water was compared by overlap (IoU, pass ≥ 0.6;
the plan against itself scores 0.85–0.88). The full rows are in `results.json`.

| town | strength | prompt | check | moved | water IoU | moved stops (tiles) | file |
|---|---|---|---|---|---|---|---|
| port | 0.3 | v1 | pass | 0 | 0.844 | — | port-s0.3-probe.jpg |
| port | 0.7 | v1 | FAIL | 1 | 0.541 | The Mines Road 10,0 | port-s0.7-probe.jpg |
| port | 0.5 | v1 | pass | 0 | 0.816 | — | port-s0.5-probe.jpg |
| port | 0.6 | v1 | pass* | 0 | 0.692 | — | port-s0.6-probe.jpg |
| village | 0.55 | v1 | FAIL | 2 | 0.812 | The Green −6,8.5; The Moor Track 8,10 | village-s0.55.jpg |
| market | 0.55 | v1 | pass | 0 | 0.812 | — | market-s0.55.jpg |
| port | 0.55 | v1 | FAIL | 1 | 0.706 | The Combine Office 10,−1 | port-s0.55.jpg |
| industrial | 0.55 | v1 | pass | 0 | — | — | industrial-s0.55.jpg |
| port | 0.55 | v2 | FAIL | 1 | 0.688 | The Combine Office 10,−1 | port-s0.55-v2.jpg |
| village | 0.55 | v2 | FAIL | 1 | 0.780 | Hobb's Mill 6,9 (the mill was painted over as field) | village-s0.55-v2.jpg |
| **village** | **0.5** | v2 | **pass** | 0 | 0.838 | — | **village-s0.5-v2.jpg** |
| **market** | **0.5** | v2 | **pass** | 0 | 0.737 | — | **market-s0.5-v2.jpg** |
| **port** | **0.5** | v2 | **pass** | 0 | 0.813 | — | **port-s0.5-v2.jpg** |
| **industrial** | **0.5** | v2 | **pass** | 0 | — | — | **industrial-s0.5-v2.jpg** |

\* It passes the automated check, but by eye the painter added a second lighthouse on the south bank.

- **v1** named the places in the prompt. The painter answered with painted letters and doubled the lighthouse.
- **v2** is the prompt the app now sends: kinds and spots only, roads left out, and the plan render draws the
  lighthouse as a white tower on its rock.
- **The four bold rows are the chosen paintings**, at the app's strength of 0.5. On this painter a lower strength
  keeps more of the plan, so «the strength goes up» meant going from 0.55 down to 0.5.
- The contact sheets (`contact-sheet-*.jpg`) put the plan on the left and the painting on the right. Yellow outlines
  show the lots; dots show where the check found each one: green kept, red moved, grey unclear.
- The hover-and-look over the chosen paintings is in `../check.json` (37/37) and `../town-*-painted*.jpg`.

**Part 4 added a 15th painting**, $0.01, total $0.15:
- It is the proof campaign's river port «Ironmouth», painted from the records the real-DM opening wrote
  (`../proof/records-opening.json`), with the same prompt, strength and check.
- File: `proof-s0.5.jpg`, plan in `proof-plan.jpg`.
- Result: **pass**, 0 moved, water IoU 0.833.
