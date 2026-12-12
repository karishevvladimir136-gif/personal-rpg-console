# NOTICE — the films' music (TOWN_FILM_1 item 6)

Three instrumental tracks generated through fal by **Lyria 3 Pro** (`fal-ai/lyria3/pro`, the app's default music model)
through the app's own music door (`generateFalMusic`, src/lib/audio/fal-music.ts). Its fal page, read 2026-12-12 before
the first call: page badge «Commercial use»; «Your request will cost $0.08 per audio.» fal's Terms as ENGINE_TOWN_0 quoted
them (2026-09-08): «personal or internal business use». Prompts and loudness in `music.json`; each call a line in
`docs/runs/town-film-1-ledger.json`. Normalised to −18 LUFS (ffmpeg loudnorm, two passes, true peak −1.5 dB), MP3 192 kb/s.

- `a.mp3` — film A «The Town» (130 s); `b.mp3` — film B «They made a culture» (97 s); `c.mp3` — film C «They voted
  against us» (96 s; its first request, which named the film's title, was refused by fal's content checker).
