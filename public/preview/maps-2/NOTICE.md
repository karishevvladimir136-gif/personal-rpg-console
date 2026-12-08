# Pictures of the MAPS_2 tokens check

Drawn 2026-12-08 by fal.ai's fal-ai/flux-2/klein/9b/edit (with the synthetic Greywater style picture, public/preview/live2d/greywater/style.jpg, as the
style reference), through the app's own picture job (src/lib/visual-frame/picture-job.ts), for a synthetic campaign made by the test fixture
(tests/universal-bootstrap-fixture.mjs): the portraits of the people present (the hero, the companion Tamsin Vale, the harbour clerk Edda
Marsh) and one token per foe kind (constable, dock hand, cutthroat, wolf) — no real campaign, person or place, and nothing from any
third-party engine, demo or asset pack.

Licence, as fal's model page showed it before the first call:
- fal-ai/flux-2/klein/9b/edit (read 2026-12-08): «Commercial use» (page badge; licenseType "commercial"); «Requests cost $0.011 per megapixel of input and output. Input images will be resized to 1MP.» (https://fal.ai/models/fal-ai/flux-2/klein/9b/edit)
- fal's Terms (as read 2026-12-01 for ENGINE_2D_3B): fal does not claim IP in Output Content and does not warrant it original; the
  Services are for «personal or internal business use».

Cost (fal's page price, $0.022 a picture with the 1 MP style reference): the first run $0.154 for 7 pictures (docs/runs/maps-2/tokens.json) —
its four tokens, kept in `try1/`, drew three of the people with animal heads (the framing named «an animal» as a case); the framing was
corrected and the four tokens drawn again, $0.088 (docs/runs/maps-2/tokens-kinds.json). The repository keeps the pictures at 512 px
(public/preview/maps-2: 256 px, for the headless check's synthetic game screen).
