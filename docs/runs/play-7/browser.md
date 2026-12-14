# Play 7 · Looking, acting and coming back

These are **isolated component runs** in headless Edge on Windows, with invented campaigns. Each run used its own profile, bundled local code and repository artwork. No live account or player data appears here. The shell, network and model results are fixtures. Use [the sandbox](../../SANDBOX.md) to repeat the player flow with real authentication and persistence when Docker is available.

## The cart in two views

[Scene on a phone](scene.png) · [Plan on a phone](plan.png) · [Second painting at 2560 px](scene-wide.png) · [Plan at 2560 px](map-wide.png)

The fixture mounted Story, the illustrated stage, party, draft, place composition and both GL map components. It ran the production WebGL2 shaders in Chromium with SwiftShader. Input came from Edge's browser automation interface at CSS pixel coordinates, including keyboard events. This caught two problems that calling a button's DOM click method directly missed. A disabled zoom control intercepted the painted cart and the cutout of a person intercepted their map cell.

| Mine painting | Viewport | Cart x, y | Checks passed |
|---|---|---|---|
| A | 390 × 844 | 243, 185 | 33 / 33 |
| B | 390 × 844 | 306, 179 | 33 / 33 |
| A | 2560 × 1440 | 1181, 882 | 33 / 33 |
| B | 2560 × 1440 | 1537, 847 | 33 / 33 |

We used [painting A](../engine-2d-3c/paint/mine-a-nano.jpg) and [painting B](../engine-2d-3c/paint/mine-b-nano.jpg) with independently supplied anchors, Iva and Bor, a cart and one tactical sketch. The sketch key stayed `1vohzg2` across both images. This establishes alignment with known points. Automatic placement on a new illustration still needs separate measurement.

1. Click the cart in the painting. Inspect without editing or sending. Zoom, press **M** for Plan, and find the same highlighted cart.
2. Select Bor and Iva from their figures and labels. Fit and zoom the plan. Select the cart again and return to Scene. Check the same plan canvas survives.
3. Place the caret between quotation marks in a half-written sentence. Insert the noun. Check focus and text on both sides. Undo once from the keyboard and once with the button.
4. Transfer the lamp from Bor to Iva. It follows the person on both surfaces. Remove the visible carrier, then bring them back. Check that a direction cue for a sound doesn't identify a person. Opt into sound and exercise its controls with system playback muted.
5. With the plan hidden behind the painting, verify no further draws after it has acknowledged the current state. The four settled 250 ms samples had zero `drawArrays` calls. Switching back resumed drawing. This is a narrow idle-work measurement. There is no physical GPU, battery or sound-quality benchmark here.

The four completed runs produced no action submissions, unexpected requests, script faults or width overflow. Some launches timed out during Edge startup. All four combinations were run through to completion on the finished interface. These fixtures don't test a phone's actual touch keyboard.

## Darkness and earlier visits

[Encounter on a narrow floor](floor.png) · [Return to the cart](return.png) · [Earlier visit and a theory](notes.png) · [Journal on desktop](journal.png)

- The real dungeon component used synthetic map data. We tried 390 × 844 in paint and ink, 390 × 260, 1440 × 900 and 2560 × 1440. A first-sighting banner could announce a scavenger outside the narrow camera. A visible encounter now gets priority. Looking at a remembered floor, descending and returning no longer leaves that old floor selected. The main paths passed 22 interaction checks each. Four deliberate interactions made drafts. Panning, fitting, zooming and reading another floor made none.
- SceneJournal ran at 320, 390, 1440 and 2560 pixels wide. Each completed 18 assertions, including a text-only location between two illustrated visits, a prior sighting, failed searches, matching Russian е and ё, editing a search result, and returning to the original timeline after trying another one with the same turn IDs. The small header was initially 7 px wider than its container. The final measurement was 280 px inside 280 px.
- The first witnessed picture wins. The tab remembers at most 120 location frames. No remembered frame upgrades itself to a later picture. This feature does not reconstruct a visit the tab never saw. A prior observation is evidence of what was visible then, never proof that something missing today was destroyed.
- Bookmarks and personal theories live in the browser tab. They are separate from campaign pins, submissions and public narration. Switching activation hides the prior notes. They are outside the save file. Browser storage is local, not encrypted. If storage fails, the editor warns the player to copy their notes before leaving.

## A die with an unfinished sentence

At 390 px the actual GameplayComposer and AskCard were mounted in Story, Classic and across the switch between them. Requests went to an in-memory test double.

- With `Бор, я попрошу тебя ` in the draft, a double activation sent the roll answer once and left the exact draft after commit and remount. A cancelled attempt could be tried again. A stale activation did not submit.
- A separate resource choice asked before replacing the draft. Cancelling sent nothing. Explicit confirmation on retry sent one action.
- After switching activation, a delayed success and a delayed rejection left the newly reviewed draft alone. The late rejection no longer triggered another lookup or refresh. The previous provisional text disappeared and the old listener could not publish another chunk.

The database interruption test is a separate run with [two real turn loops and PGlite](../../../tests/play-7-interrupted.test.mjs). Joining the browser and database paths in the authenticated sandbox is still required.
