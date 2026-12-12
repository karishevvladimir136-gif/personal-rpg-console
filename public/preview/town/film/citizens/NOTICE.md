# NOTICE — the citizens' cut-outs (TOWN_FILM_1 item 5b)

Painted through fal by **Nano Banana Pro edit** (`fal-ai/nano-banana-pro/edit`; «License: Commercial use permitted»,
«SynthID digital watermarking on all outputs», read 2026-12-12) through the app's door `generateFalImage`, on a flat
magenta ground, one line of look per citizen (`scripts/town-film/citizens.json`: the session's age, build and garment;
the thing in hand is one of the citizen's two belongings in the record). The standing pose from the project's style
reference; the walking pose from that citizen's standing picture. The ground is removed by our own cut
(`scripts/town-film/pictures.mjs` cutFigure: cutByKey → the pockets → binarizeAlpha → fitInteger, src/lib/pictures/),
each cut's report in `docs/runs/town-film-1-ledger.json` and `docs/runs/town-film-1/paint.json`. The model's own files are
not committed (their sha256 prefixes are in paint.json).

Used by the films (manifest.json): Alder, Birch, Cedar, Dune, Fern, Heath, Iris, Juniper — both poses each.
Not used: **Gale** (both standing paintings over the fringe limit: no file) and **Elm** (the standing figure passes and is
here as `elm-stand.png`; both walking paintings are over the fringe limit) — the two are drawn as the town page's ring.
