"use client";

import { useEffect, useState } from "react";
import { computeStyleLook, readStyleLook } from "@/lib/ui/pictures-client";
import type { StyleLook } from "@/lib/visual-frame/palette";

// MERGE_PLAY_2 a4.1 / a4.3 (contract 5's input): the campaign style's look for the state builders — the palette (side
// colours), the reference's mean saturation and value (the grade). Read once per campaign and style change; a style
// that has a reference but no palette card yet (uploaded in Settings, or from before this stage) gets its numbers
// computed here once, from the reference through the same-origin door, and kept on the server.
export function useStyleLook(campaignId: string, styleKey?: string | null): StyleLook | null {
  const [look, setLook] = useState<{ campaignId: string; look: StyleLook | null } | null>(null);
  useEffect(() => {
    let alive = true;
    void (async () => {
      const answer = await readStyleLook(campaignId);
      if (!alive) return;
      if (answer.look || !answer.needsPalette || !answer.styleId) { setLook({ campaignId, look: answer.look }); return; }
      const saved = await computeStyleLook(campaignId, answer.styleId);
      if (alive) setLook({ campaignId, look: saved?.look ?? null });
    })().catch(() => { /* no look: no grade, today's side colours */ });
    return () => { alive = false; };
  }, [campaignId, styleKey]);
  return look && look.campaignId === campaignId ? look.look : null;
}
